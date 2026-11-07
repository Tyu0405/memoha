import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import sql from "mssql";
import { createCatalogPool } from "../../server/db/pools.ts";
import { validateAffiliateUrl } from "./validate-url.ts";

type Campaign = { id: string; name: string; merchant: string; status: number; approval: string };
type Settings = { providerCode: "ACCESSTRADE"; configured: boolean; apiKeyMasked: string | null; publisherId: string | null; utmSource: string | null; utmMedium: string | null; utmCampaign: string | null; campaignMapping: Record<string,string>; campaigns: Campaign[]; isActive: boolean; lastVerifiedAt: string | null; updatedAt: string | null };
const keyBytes = () => {
  const hex = process.env.CATALOG_ENCRYPTION_KEY?.trim();
  if (!hex || !/^[a-f0-9]{64}$/i.test(hex)) throw Object.assign(new Error("Thiếu CATALOG_ENCRYPTION_KEY 32-byte hex."), { statusCode: 502 });
  return Buffer.from(hex, "hex");
};
function seal(value: string) {
  const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", keyBytes(), iv);
  const body = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return Buffer.concat([Buffer.from([1]), iv, cipher.getAuthTag(), body]);
}
function open(blob: Buffer): string {
  if (blob[0] !== 1) throw new Error("Unknown encryption key version");
  const decipher = createDecipheriv("aes-256-gcm", keyBytes(), blob.subarray(1,13));
  decipher.setAuthTag(blob.subarray(13,29));
  return Buffer.concat([decipher.update(blob.subarray(29)), decipher.final()]).toString("utf8");
}
function mapped(row: any): Settings {
  const key = row?.api_key ? open(row.api_key) : null;
  return { providerCode:"ACCESSTRADE", configured:Boolean(key), apiKeyMasked:key ? `••••${key.slice(-4)}` : null,
    publisherId:row?.publisher_id ?? null, utmSource:row?.utm_source ?? "memoha", utmMedium:row?.utm_medium ?? "crm_gift_catalog", utmCampaign:row?.utm_campaign ?? "gift_recommendation",
    campaignMapping:JSON.parse(row?.campaign_mapping_json ?? "{}"), campaigns:JSON.parse(row?.campaign_cache_json ?? "[]"), isActive:Boolean(row?.is_active),
    lastVerifiedAt:row?.last_verified_at?.toISOString() ?? null, updatedAt:row?.updated_at?.toISOString() ?? null };
}
async function settingsRow() {
  const pool=createCatalogPool();
  try { await pool.connect();
    let row=(await pool.request().query("SELECT TOP 1 * FROM dbo.CatalogAffiliateSettings WHERE provider_code='ACCESSTRADE'")).recordset[0];
    const envKey=process.env.ACCESSTRADE_API_KEY?.trim();
    if (envKey && !row?.api_key) {
      await pool.request().input("key",sql.VarBinary(4096),seal(envKey)).query("UPDATE dbo.CatalogAffiliateSettings SET api_key=@key,is_active=1,updated_at=SYSUTCDATETIME() WHERE provider_code='ACCESSTRADE'; IF @@ROWCOUNT=0 INSERT dbo.CatalogAffiliateSettings(provider_code,api_key,is_active) VALUES('ACCESSTRADE',@key,1)");
      row=(await pool.request().query("SELECT TOP 1 * FROM dbo.CatalogAffiliateSettings WHERE provider_code='ACCESSTRADE'")).recordset[0];
    }
    return row;
  } finally { await pool.close(); }
}
export async function getSettings(): Promise<Settings> {
  let row=await settingsRow();
  if(row?.api_key && !row.last_verified_at) { try { await verifyAccessTrade(); row=await settingsRow(); } catch { /* Keep prior settings when upstream is down. */ } }
  return mapped(row);
}
export async function getAccessKey() { const row=await settingsRow(); return row?.api_key ? open(row.api_key) : null; }
export async function putSettings(input: any) {
  if (!input || typeof input!=="object" || Array.isArray(input) || input.apiKey===null) throw new Error("Cấu hình không hợp lệ.");
  const allowed=new Set(["apiKey","publisherId","utmSource","utmMedium","utmCampaign","campaignMapping","isActive"]);
  if (Object.keys(input).some(k=>!allowed.has(k))) throw new Error("Trường cấu hình không hợp lệ.");
  const row=await settingsRow(), prior=mapped(row);
  const merged={...prior,...input};
  if (input.apiKey!==undefined && (typeof input.apiKey!=="string" || !input.apiKey.trim())) throw new Error("Access key không hợp lệ.");
  if (merged.isActive && !row?.api_key && !input.apiKey) throw new Error("Cần Access key trước khi kích hoạt.");
  for (const key of ["publisherId","utmSource","utmMedium","utmCampaign"]) if (merged[key]!=null && (typeof merged[key]!=="string" || merged[key].length>128)) throw new Error("Trường cấu hình quá dài.");
  const mapping=merged.campaignMapping;
  if (!mapping || typeof mapping!=="object" || Array.isArray(mapping) || Object.entries(mapping).some(([k,v])=>!/[A-Z]/.test(k) || typeof v!=="string" || !prior.campaigns.some(c=>c.id===v))) throw new Error("Campaign mapping chưa được xác minh.");
  const pool=createCatalogPool(); try { await pool.connect();
    await pool.request().input("key",sql.VarBinary(4096),input.apiKey?seal(input.apiKey.trim()):row?.api_key??null).input("publisher",sql.NVarChar(128),merged.publisherId)
      .input("source",sql.NVarChar(128),merged.utmSource).input("medium",sql.NVarChar(128),merged.utmMedium).input("campaign",sql.NVarChar(128),merged.utmCampaign)
      .input("mapping",sql.NVarChar(sql.MAX),JSON.stringify(mapping)).input("active",sql.Bit,merged.isActive)
      .query("UPDATE dbo.CatalogAffiliateSettings SET api_key=@key,publisher_id=@publisher,utm_source=@source,utm_medium=@medium,utm_campaign=@campaign,campaign_mapping_json=@mapping,is_active=@active,updated_at=SYSUTCDATETIME() WHERE provider_code='ACCESSTRADE'; IF @@ROWCOUNT=0 INSERT dbo.CatalogAffiliateSettings(provider_code,api_key,publisher_id,utm_source,utm_medium,utm_campaign,campaign_mapping_json,is_active) VALUES('ACCESSTRADE',@key,@publisher,@source,@medium,@campaign,@mapping,@active)");
  } finally { await pool.close(); }
  return getSettings();
}
export async function accessTrade(path: string, key: string, body?: object) {
  const response=await fetch(`https://api.accesstrade.vn/v1/${path}`,{method:body?"POST":"GET",headers:{Authorization:`Token ${key}`,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(8000),cache:"no-store"});
  if (!response.ok) throw Object.assign(new Error("AccessTrade không khả dụng."),{statusCode:response.status===408?504:502});
  return response.json();
}
export async function verifyAccessTrade(temporaryKey?: string) {
  const key=temporaryKey?.trim() || await getAccessKey(); if(!key) throw new Error("Chưa cấu hình AccessTrade.");
  const campaigns:Campaign[]=[];
  for(let page=1;page<=20;page++) {
    const data=await accessTrade(`campaigns?approval=successful&limit=100&page=${page}`,key);
    if(!Array.isArray(data?.data)) throw Object.assign(new Error("AccessTrade response invalid"),{statusCode:502});
    campaigns.push(...data.data.filter((c:any)=>c.approval==="successful" && c.status===1).map((c:any)=>({id:String(c.id),name:String(c.name),merchant:String(c.merchant),status:c.status,approval:c.approval})));
    if(data.data.length<100) break;
  }
  if(!temporaryKey) { const pool=createCatalogPool(); try {await pool.connect();
    const row=(await pool.request().query("SELECT campaign_mapping_json FROM dbo.CatalogAffiliateSettings WHERE provider_code='ACCESSTRADE'")).recordset[0];
    const mapping:Record<string,string>=JSON.parse(row?.campaign_mapping_json||"{}");
    for(const campaign of campaigns){const merchant=campaign.merchant.toLowerCase();const platform=merchant.includes("shopee")?"SHOPEE":merchant.includes("lazada")?"LAZADA":merchant.includes("tiki")?"TIKI":merchant.includes("tiktok")?"TIKTOK":null;if(platform&&!mapping[platform])mapping[platform]=campaign.id;}
    await pool.request().input("cache",sql.NVarChar(sql.MAX),JSON.stringify(campaigns)).input("mapping",sql.NVarChar(sql.MAX),JSON.stringify(mapping)).query("UPDATE dbo.CatalogAffiliateSettings SET campaign_cache_json=@cache,campaign_mapping_json=@mapping,last_verified_at=SYSUTCDATETIME(),updated_at=SYSUTCDATETIME() WHERE provider_code='ACCESSTRADE'");
  } finally{await pool.close();} }
  return {connected:true,verifiedAt:new Date().toISOString(),campaigns,count:campaigns.length};
}
export function platformFor(url: string) { const host=new URL(url).hostname.toLowerCase(); return host.includes("shopee")||host==="shp.ee"?"SHOPEE":host.includes("lazada")?"LAZADA":host.includes("tiki.vn")?"TIKI":host.includes("tiktok")?"TIKTOK":"OTHER"; }
export async function convertOne(input:string,campaignId?:string) {
  const submitted=validateAffiliateUrl(input).href;
  const shortHosts=new Set(["s.shopee.vn","shp.ee","s.lazada.vn","vt.tiktok.com","shorten.asia","go.isclix.com"]);
  const originalUrl=shortHosts.has(new URL(submitted).hostname.toLowerCase()) ? (await import("./safe-fetch.ts")).safeFetch(submitted).then(r=>r.url) : submitted;
  const resolved=await originalUrl;
  await (await import("./safe-fetch.ts")).assertPublicUrl(resolved);
  const settings=await getSettings(), key=await getAccessKey();
  if(!settings.isActive || !key) throw new Error("AccessTrade chưa được kích hoạt.");
  const platform=platformFor(resolved), id=campaignId || settings.campaignMapping[platform];
  if(!id) return {status:"unmatched",value:{originalUrl:resolved,affiliateUrl:resolved,campaignId:null}};
  if(!settings.campaigns.some(c=>c.id===id)) throw new Error("Campaign chưa được xác minh.");
  const data=await accessTrade("product_link/create",key,{campaign_id:id,urls:[resolved],utm_source:settings.utmSource,utm_medium:settings.utmMedium,utm_campaign:settings.utmCampaign});
  const link=data?.data?.success_link?.[0], affiliateUrl=link?.short_link || link?.aff_link;
  if(!affiliateUrl) throw Object.assign(new Error("AccessTrade không trả liên kết."),{statusCode:502});
  return {status:"converted",value:{originalUrl:resolved,affiliateUrl:validateAffiliateUrl(affiliateUrl).href,campaignId:id}};
}

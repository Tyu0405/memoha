"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { CatalogGift, CatalogGroup } from "../../../features/catalog/types.ts";

const groups: CatalogGroup[] = ["Gia đình", "Người thương", "Bạn thân", "Bạn bè"];
const inputStyle = { width: "100%", boxSizing: "border-box" as const, border: "1px solid #d8e3da", borderRadius: 12, padding: ".7rem .8rem", background: "#fdfbf7", color: "#2d312e", font: "inherit" };

export default function CatalogAdminPage() {
  const [items, setItems] = useState<CatalogGift[]>([]);
  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState("SHOPEE");
  const [affiliateUrl, setAffiliateUrl] = useState("");
  const [originalUrl, setOriginalUrl] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [likeTags, setLikeTags] = useState("");
  const [tabooTags, setTabooTags] = useState("");
  const [selectedGroups, setSelectedGroups] = useState<CatalogGroup[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    const response = await fetch("/api/admin/catalog-gifts");
    const data = await response.json();
    if (response.ok) setItems(data.items);
    else setError(data.message || "Không thể tải danh mục.");
  }
  useEffect(() => { load().catch(() => setError("Không thể kết nối danh mục.")); }, []);

  async function publish(event: FormEvent) {
    event.preventDefault(); setError(""); setNotice("");
    const tags = [
      ...likeTags.split(",").map(text => text.trim()).filter(Boolean).map(text => ({ type: "LIKE", text })),
      ...tabooTags.split(",").map(text => text.trim()).filter(Boolean).map(text => ({ type: "TABOO", text })),
    ];
    const response = await fetch("/api/admin/catalog-gifts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title, description, imageUrl: imageUrl || null, platform, affiliateUrl, originalUrl: originalUrl || null, tags, groups: selectedGroups }) });
    const data = await response.json();
    if (!response.ok) { setError(data.message || "Chưa lưu được sản phẩm."); return; }
    setTitle(""); setAffiliateUrl(""); setOriginalUrl(""); setDescription(""); setImageUrl(""); setLikeTags(""); setTabooTags(""); setSelectedGroups([]); setNotice("Đã thêm sản phẩm vào danh mục."); await load();
  }

  async function toggle(item: CatalogGift) {
    const response = await fetch(`/api/admin/catalog-gifts/${item.catalogItemId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ isActive: !item.isActive }) });
    if (!response.ok) { setError("Chưa cập nhật được trạng thái sản phẩm."); return; }
    setItems(current => current.map(row => row.catalogItemId === item.catalogItemId ? { ...row, isActive: !row.isActive } : row));
  }

  return <main aria-label="Quản lý danh mục quà" style={{ maxWidth: 1040, margin: "0 auto", padding: "clamp(1rem,4vw,2.5rem)", color: "#2d312e" }}>
    <p style={{ color: "#58735e", margin: 0 }}>Quản trị nội dung</p><h1 style={{ margin: ".25rem 0" }}>Danh mục quà tặng</h1><p style={{ color: "#717873" }}>Nhập liên kết tiếp thị đã tạo sẵn. Không có trường giá hay tự tạo affiliate link.</p>
    {error && <p role="alert" style={{ color: "#a55252" }}>{error}</p>}{notice && <p role="status" style={{ color: "#58735e" }}>{notice}</p>}
    <form onSubmit={publish} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(230px,1fr))", gap: ".9rem", padding: "1.2rem", borderRadius: 20, background: "#e8efe9", boxShadow: "0 10px 30px -5px rgba(45,49,46,.05)" }}>
      <label>Tên sản phẩm<input required maxLength={255} value={title} onChange={e => setTitle(e.target.value)} style={inputStyle} /></label>
      <label>Nền tảng<input required maxLength={32} value={platform} onChange={e => setPlatform(e.target.value)} style={inputStyle} /></label>
      <label>Liên kết tiếp thị *<input required type="url" value={affiliateUrl} onChange={e => setAffiliateUrl(e.target.value)} placeholder="https://…" style={inputStyle} /></label>
      <label>Liên kết sản phẩm gốc (tùy chọn)<input type="url" value={originalUrl} onChange={e => setOriginalUrl(e.target.value)} placeholder="https://…" style={inputStyle} /></label>
      <label>Mô tả<textarea maxLength={1000} value={description} onChange={e => setDescription(e.target.value)} style={inputStyle} /></label>
      <label>Ảnh sản phẩm (HTTPS)<input type="url" value={imageUrl} onChange={e => setImageUrl(e.target.value)} placeholder="https://…" style={inputStyle} /></label>
      <label>Thẻ sở thích, phân tách bằng dấu phẩy<input value={likeTags} onChange={e => setLikeTags(e.target.value)} placeholder="trà xanh, cắm trại" style={inputStyle} /></label>
      <label>Thẻ cần tránh, phân tách bằng dấu phẩy<input value={tabooTags} onChange={e => setTabooTags(e.target.value)} placeholder="thủy tinh, hương liệu" style={inputStyle} /></label>
      <fieldset style={{ border: "1px solid #c8d8cc", borderRadius: 12 }}><legend>Nhóm phù hợp</legend>{groups.map(group => <label key={group} style={{ display: "block" }}><input type="checkbox" checked={selectedGroups.includes(group)} onChange={e => setSelectedGroups(current => e.target.checked ? [...current, group] : current.filter(value => value !== group))} /> {group}</label>)}</fieldset>
      <button type="submit" style={{ alignSelf: "end", border: 0, borderRadius: 999, padding: ".75rem 1rem", color: "white", background: "#58735e", cursor: "pointer", font: "inherit" }}>Thêm sản phẩm</button>
    </form>
    <section aria-label="Sản phẩm đã nhập" style={{ marginTop: "1.5rem" }}><h2 style={{ fontSize: "1.15rem" }}>Đã nhập thủ công</h2><ul style={{ listStyle: "none", padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: ".8rem" }}>
      {items.map(item => <li key={item.catalogItemId} style={{ borderRadius: 18, padding: "1rem", background: "white", boxShadow: "0 10px 30px -5px rgba(45,49,46,.05)" }}><strong>{item.title}</strong><p style={{ margin: ".3rem 0", color: "#717873" }}>{item.platform} · {item.clickCount} lượt xem · {item.isActive ? "Đang hiển thị" : "Đã ẩn"}</p><a href={item.affiliateUrl} target="_blank" rel="noreferrer" style={{ color: "#58735e", overflowWrap: "anywhere" }}>Liên kết tiếp thị ↗</a>{item.originalUrl && <p style={{ overflowWrap: "anywhere", fontSize: ".85rem" }}>Gốc: {item.originalUrl}</p>}<button type="button" onClick={() => toggle(item)} style={{ marginTop: ".7rem", border: "1px solid #cad8cd", borderRadius: 999, padding: ".45rem .8rem", background: "#fdfbf7", color: "#405b46", cursor: "pointer" }}>{item.isActive ? "Ẩn sản phẩm" : "Hiện sản phẩm"}</button></li>)}
    </ul></section>
  </main>;
}

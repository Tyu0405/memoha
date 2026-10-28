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
  const [publishing, setPublishing] = useState(false);
  const [togglingId, setTogglingId] = useState("");

  async function load() {
    const response = await fetch("/api/admin/catalog-gifts");
    const data = await response.json();
    if (response.ok) setItems(data.items);
    else setError(data.message || "Không thể tải danh mục.");
  }
  useEffect(() => { load().catch(() => setError("Không thể kết nối danh mục.")); }, []);

  async function publish(event: FormEvent) {
    event.preventDefault(); setError(""); setNotice("");
    setPublishing(true);
    const tags = [
      ...likeTags.split(",").map(text => text.trim()).filter(Boolean).map(text => ({ type: "LIKE", text })),
      ...tabooTags.split(",").map(text => text.trim()).filter(Boolean).map(text => ({ type: "TABOO", text })),
    ];
    const response = await fetch("/api/admin/catalog-gifts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title, description, imageUrl: imageUrl || null, platform, affiliateUrl, originalUrl: originalUrl || null, tags, groups: selectedGroups }) });
    const data = await response.json();
    if (!response.ok) setError(data.message || "Chưa lưu được sản phẩm.");
    else { setTitle(""); setAffiliateUrl(""); setOriginalUrl(""); setDescription(""); setImageUrl(""); setLikeTags(""); setTabooTags(""); setSelectedGroups([]); setNotice("Đã thêm sản phẩm vào danh mục."); await load(); }
    setPublishing(false);
  }

  async function toggle(item: CatalogGift) {
    setError(""); setTogglingId(item.catalogItemId);
    const response = await fetch(`/api/admin/catalog-gifts/${item.catalogItemId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ isActive: !item.isActive }) });
    if (!response.ok) setError("Chưa cập nhật được trạng thái sản phẩm.");
    else setItems(current => current.map(row => row.catalogItemId === item.catalogItemId ? { ...row, isActive: !row.isActive } : row));
    setTogglingId("");
  }

  return <main aria-label="Quản lý danh mục quà" className="catalog-page">
    <header className="catalog-header"><p>Quản trị nội dung</p><h1>Danh mục quà tặng</h1><p>Nhập liên kết tiếp thị đã tạo sẵn. Không có trường giá hay tự tạo affiliate link.</p></header>
    {error && <p role="alert" className="gift-feedback">{error}</p>}{notice && <p role="status" className="gift-feedback">{notice}</p>}
    <form onSubmit={publish} className="catalog-form" aria-busy={publishing}>
      <label>Tên sản phẩm<input required maxLength={255} value={title} onChange={e => setTitle(e.target.value)} style={inputStyle} /></label>
      <label>Nền tảng<input required maxLength={32} value={platform} onChange={e => setPlatform(e.target.value)} style={inputStyle} /></label>
      <label>Liên kết tiếp thị *<input required type="url" value={affiliateUrl} onChange={e => setAffiliateUrl(e.target.value)} placeholder="https://…" style={inputStyle} /></label>
      <label>Liên kết sản phẩm gốc (tùy chọn)<input type="url" value={originalUrl} onChange={e => setOriginalUrl(e.target.value)} placeholder="https://…" style={inputStyle} /></label>
      <label>Mô tả<textarea maxLength={1000} value={description} onChange={e => setDescription(e.target.value)} style={inputStyle} /></label>
      <label>Ảnh sản phẩm (HTTPS)<input type="url" value={imageUrl} onChange={e => setImageUrl(e.target.value)} placeholder="https://…" style={inputStyle} /></label>
      <label>Thẻ sở thích, phân tách bằng dấu phẩy<input value={likeTags} onChange={e => setLikeTags(e.target.value)} placeholder="trà xanh, cắm trại" style={inputStyle} /></label>
      <label>Thẻ cần tránh, phân tách bằng dấu phẩy<input value={tabooTags} onChange={e => setTabooTags(e.target.value)} placeholder="thủy tinh, hương liệu" style={inputStyle} /></label>
      <fieldset style={{ border: "1px solid #c8d8cc", borderRadius: 12 }}><legend>Nhóm phù hợp</legend>{groups.map(group => <label key={group} style={{ display: "block" }}><input type="checkbox" checked={selectedGroups.includes(group)} onChange={e => setSelectedGroups(current => e.target.checked ? [...current, group] : current.filter(value => value !== group))} /> {group}</label>)}</fieldset>
      <button type="submit" disabled={publishing}>{publishing ? "Đang thêm…" : "Thêm sản phẩm"}</button>
    </form>
    <section aria-label="Sản phẩm đã nhập" className="catalog-items"><h2>Đã nhập thủ công</h2><ul>
      {items.map(item => <li key={item.catalogItemId}><strong>{item.title}</strong><p>{item.platform} · {item.clickCount} lượt xem · {item.isActive ? "Đang hiển thị" : "Đã ẩn"}</p><a href={item.affiliateUrl} target="_blank" rel="noreferrer">Liên kết tiếp thị</a>{item.originalUrl && <p>Gốc: {item.originalUrl}</p>}<button type="button" disabled={togglingId === item.catalogItemId} onClick={() => toggle(item)}>{togglingId === item.catalogItemId ? "Đang cập nhật…" : item.isActive ? "Ẩn sản phẩm" : "Hiện sản phẩm"}</button></li>)}
    </ul></section>
  </main>;
}

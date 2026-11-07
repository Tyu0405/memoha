import { test } from "node:test";
import assert from "node:assert/strict";
import { CURATED_PREMIUM_GIFTS, priceRangeFor, qualityGate, sanitizeTitle, type QualityCandidate } from "../../../src/features/catalog/ai-trend-engine.ts";
import { enrichGift } from "../../../src/features/catalog/metadata-extractor.ts";

test("title sanitizer removes only promo material", () => {
  assert.equal(sanitizeTitle("[CHÍNH HÃNG] Hộp Quà Trà Thảo Mộc (NHẬP MÃ ANTRA50 Giảm 50K) 🔥"), "Hộp Quà Trà Thảo Mộc");
  assert.equal(sanitizeTitle("[HOT SALE] Nước Hoa 100ml — Maison Margiela #sale"), "Nước Hoa 100ml — Maison Margiela");
  assert.match(sanitizeTitle("Máy ảnh Sony A7 IV 500g"), /A7 IV 500g/);
});
const candidate:QualityCandidate={name:"Trà Thảo Mộc",link:"https://shopee.vn/p",image:"https://example.com/i.jpg",shop_name:"Trà An",priceVnd:299999,rating:4.7,deliveredSales:100,merchantTier:1,currency:"VND"};
test("quality gate uses evidenced merchant, sales, rating and price boundaries", () => {
  assert.equal(qualityGate(candidate,true,"UNDER_300K"),null);
  assert.equal(qualityGate({...candidate,priceVnd:300000},true,"UNDER_300K"),"OUTSIDE_PRICE_RANGE");
  assert.equal(priceRangeFor(1_000_000),"OVER_1M");
  assert.equal(qualityGate({...candidate,priceVnd:1_000_000,rating:4.8,deliveredSales:30}),null);
  assert.equal(qualityGate({...candidate,priceVnd:1_000_000,rating:4.7,deliveredSales:30}),"LOW_SOCIAL_PROOF");
  assert.equal(qualityGate({...candidate,deliveredSales:99}),"LOW_SOCIAL_PROOF");
  assert.equal(qualityGate({...candidate,merchantTier:2},true),"UNVERIFIED_MERCHANT");
  assert.equal(qualityGate({...candidate,merchantTier:2},false),null);
  assert.equal(qualityGate({...candidate,merchantTier:3},false),"UNVERIFIED_MERCHANT");
  assert.equal(qualityGate({...candidate,rating:NaN}),"UNKNOWN_SOCIAL_PROOF");
  assert.equal(qualityGate({...candidate,currency:""}),"UNKNOWN_PRICE");
  assert.equal(qualityGate({...candidate,shop_name:"TapHoaGiaRe"}),"BLACKLIST_SHOP");
});
test("105 editorial gifts are complete reference data, not fabricated quality evidence", () => {
  assert.equal(CURATED_PREMIUM_GIFTS.length,105);
  assert.ok(CURATED_PREMIUM_GIFTS.every(g=>g.name&&g.desc&&g.link&&g.image&&g.shop_name&&g.occasion&&g.season&&g.target_groups.length&&g.price_range));
  assert.ok(CURATED_PREMIUM_GIFTS.every(g=>!("rating" in g)&&!("deliveredSales" in g)));
});
const corpus: Array<[string,string]> = [
  ["Nồi chiên không dầu","#gia_dung"],["Chảo chống dính","#nau_an"],["Bộ ấm chén","#do_dung_ban_an"],["Hộp đựng trang sức","#sap_xep_nha_cua"],
  ["Chăn len","#noi_that"],["Khăn giấy","#khan_giay"],["Nước lau sàn","#don_dep"],["Áo sơ mi","#thoi_trang"],
  ["Túi xách nữ","#phu_kien"],["Nhẫn bạc","#trang_suc"],["Đồng hồ đeo tay","#dong_ho"],["Giày da","#giay_dep"],
  ["Khăn lụa","#khan_choang"],["Serum dưỡng da","#cham_soc_da"],["Son môi","#my_pham"],["Nước hoa","#huong_thom"],
  ["Máy massage","#thu_gian"],["Trà thảo mộc","#tra"],["Cà phê rang","#ca_phe"],["Hạt dinh dưỡng","#hat_dinh_duong"],
  ["Socola đen","#socola"],["Bánh trung thu","#am_thuc"],["Đặc sản miền núi","#am_thuc"],["Giỏ trái cây","#trai_cay"],
  ["Bó hoa hồng","#hoa_tuoi"],["Sách truyện","#doc_sach"],["Sổ tay","#van_phong_pham"],["Màu vẽ","#nghe_thuat"],
  ["Gốm Bát Tràng","#thu_cong"],["Đồ chơi trẻ em","#do_choi"],["Bàn cờ vua","#tro_choi"],["Đàn guitar","#am_nhac"],
  ["Tai nghe không dây","#am_thanh"],["Ốp lưng điện thoại","#cong_nghe"],["Máy ảnh","#nhiep_anh"],["Thảm yoga","#the_thao"],
  ["Vali du lịch","#du_lich"],["Cây cảnh","#cay_canh"],["Đồ chơi thú cưng","#thu_cung"],["Máy đo huyết áp","#cham_soc_suc_khoe"],
];
test("40 category corpus emits canonical tags without generic filler", () => {
  for(const [title,tag] of corpus) {
    const tags=enrichGift(title).tags;
    assert.ok(tags.some(item=>item.type==="LIKE"&&item.text===tag),`${title} => ${tag}`);
    assert.ok(!tags.some(item=>["#qua_tang","#can_kiem_tra_so_thich"].includes(item.text)));
  }
  assert.ok(!enrichGift("Nước hoa").tags.some(item=>item.text==="#hoa_tuoi"));
  assert.ok(!enrichGift("Bánh xe").tags.some(item=>item.text==="#am_thuc"));
  assert.equal(enrichGift("Sản phẩm không rõ loại").tags.length,0);
});

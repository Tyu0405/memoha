import sql from "mssql";
import { createCatalogPool } from "../../server/db/pools.ts";
import { accessTrade, convertOne, getAccessKey, platformFor } from "./accesstrade.ts";
import { createDraft, getDraft, type DraftInput } from "./drafts-repository.ts";
import { enrichGift, GIFT_PLACEHOLDER_IMAGE, mirrorCatalogImage } from "./metadata-extractor.ts";
import { checkedUrl } from "./safe-fetch.ts";
import { CATALOG_GROUPS, type CatalogGroup } from "./types.ts";
import { catalogStorageKey, deleteUploadedObject } from "../../server/uploads/storage.ts";

// Snapshot of real AccessTrade datafeed products verified on 2026-11-07; editorial fallback, not live sales ranking.
export const CURATED_TREND_GIFTS = [
  {
    "name": "Sơn Mộc Hoa Trà Thảo Mộc Tây Bắc HTX Vạn An",
    "desc": "Sơn mộc hoa là loại trà trà thảo mộc Tây Bắc có thành phần chính là các loại thảo mộc của vùng núi phía Tây bắc Việt Nam",
    "link": "https://shopee.vn/product/226449086/3159408401",
    "image": "https://cf.shopee.vn/file/vn-11134207-7ra0g-m8sr9ctt5xtub4",
    "shop_name": "Trà Thảo Mộc Vạn An",
    "occasion": "OCC_TET",
    "season": "Xuân",
    "price_vnd": 125000,
    "merchant_tier": 2
  },
  {
    "name": "500G Táo đỏ cắt lát táo khoanh bổ dưỡng HTX Vạn An táo đỏ Tân Cương hữu cơ sấy khô pha trà thảo mộc",
    "desc": "🌟✨🌟Shop Trà Hoa Thảo Mộc Vạn An xin kính chào Quý Khách Hàng đã ghé thăm shop🌟✨🌟                🔥Ngày hôm nay shop giới ",
    "link": "https://shopee.vn/product/226449086/3733150434",
    "image": "https://cf.shopee.vn/file/vn-11134207-7ra0g-m8txs7fthx8i88",
    "shop_name": "Trà Thảo Mộc Vạn An",
    "occasion": "OCC_TET",
    "season": "Xuân",
    "price_vnd": 85000,
    "merchant_tier": 2
  },
  {
    "name": "Trà Thảo Mộc Dưỡng Nhan Vạn An Giảm Stress Ngủ Ngon Detox Thanh Nhiệt Mát Gan Đẹp Da Ngừa Lão Hoá",
    "desc": "🌿TRÀ THẢO MỘC VẠN AN – THƯ GIÃN GIẢM STRESS, DƯỠNG NHAN ĐẸP DA, THANH MÁT CƠ THỂ, CHĂM SÓC SỨC KHỎE MỖI NGÀY =>GIÁ TRẢI ",
    "link": "https://shopee.vn/product/226449086/4220536702",
    "image": "https://cf.shopee.vn/file/vn-11134207-81ztc-mo46jty3t69yb4",
    "shop_name": "Trà Thảo Mộc Vạn An",
    "occasion": "OCC_TET",
    "season": "Xuân",
    "price_vnd": 135000,
    "merchant_tier": 2
  },
  {
    "name": "]NƯỚC HOA MINI THỎI 20ML VALENTINE DẠNG XỊT",
    "desc": "Nước hoa mini nữ tính thanh lịch, thiết kế nhỏ gọn tiện mang theo, hương thơm lưu giữ ấn tượng ngọt ngào.",
    "link": "https://shopee.vn/product/44538820/4361164876",
    "image": "https://cf.shopee.vn/file/vn-11134207-7ras8-m1w87e6027a4e6",
    "shop_name": "Phụ Kiện Xinh Store",
    "occasion": "OCC_VALENTINE",
    "season": "Xuân",
    "price_vnd": 69000,
    "merchant_tier": 2
  },
  {
    "name": "HỘP 200gr BÁNH OREO SOCOLA NHÂN KEM VANI",
    "desc": "Bánh oreo socola bọc kem vani béo ngậy, món quà ngọt ngào dễ thương cho người thương dịp lễ tình nhân.",
    "link": "https://shopee.vn/product/124962480/8638295473",
    "image": "https://cf.shopee.vn/file/vn-11134207-7r98o-lstjnv6l4x2g84",
    "shop_name": "Bánh Kẹo Nhập Khẩu",
    "occasion": "OCC_VALENTINE",
    "season": "Xuân",
    "price_vnd": 95000,
    "merchant_tier": 2
  },
  {
    "name": "Trà Cam Quế Hoa Hồng Dưỡng Nhan Giữ Ấm Mùa Đông",
    "desc": "Trà cam quế thơm nồng ấm áp kết hợp hoa hồng khô dưỡng nhan, món quà ý nghĩa chăm sóc phái đẹp.",
    "link": "https://shopee.vn/product/226449086/4556891386",
    "image": "https://cf.shopee.vn/file/vn-11134207-7ra0g-m8w1y9pqlk5q73",
    "shop_name": "Trà Thảo Mộc Vạn An",
    "occasion": "OCC_8_3",
    "season": "Xuân",
    "price_vnd": 145000,
    "merchant_tier": 2
  },
  {
    "name": "Tủ mini đựng mỹ phẩm đa năng để bàn",
    "desc": "Kệ tủ mini đựng mỹ phẩm trang điểm tiện dụng, gọn gàng, quà tặng tinh tế và thực tế cho chị em phụ nữ.",
    "link": "https://shopee.vn/product/123470472/1880668792",
    "image": "https://cf.shopee.vn/file/vn-11134207-7r98o-ll9km02058j52c",
    "shop_name": "Gia Dụng Thông Minh",
    "occasion": "OCC_8_3",
    "season": "Xuân",
    "price_vnd": 189000,
    "merchant_tier": 2
  },
  {
    "name": "[Tặng quà] MẪU NƯỚC HOA CHO NỮ HƯƠNG HOA CỎ NGỌT NGÀO",
    "desc": "Nước hoa nữ mùi hương dịu dàng thanh khiết, chiết xuất tinh dầu tự nhiên lưu hương nhẹ nhàng.",
    "link": "https://shopee.vn/product/44538820/6560575473",
    "image": "https://cf.shopee.vn/file/vn-11134207-7ras8-m23k4j109n9123",
    "shop_name": "Nước Hoa Chính Hãng",
    "occasion": "OCC_20_10",
    "season": "Thu",
    "price_vnd": 85000,
    "merchant_tier": 2
  },
  {
    "name": "Túi xách đeo chéo nữ HOT TREND phong cách Hàn Quốc",
    "desc": "Túi xách đeo chéo da PU mềm mại, kiểu dáng thanh lịch hiện đại dễ phối đồ đi làm đi chơi.",
    "link": "https://shopee.vn/product/293308941/3460447526",
    "image": "https://cf.shopee.vn/file/vn-11134207-7r98o-lu8d7f6k5j4l3e",
    "shop_name": "Túi Xách Thời Trang",
    "occasion": "OCC_20_10",
    "season": "Thu",
    "price_vnd": 159000,
    "merchant_tier": 2
  },
  {
    "name": "Túi Xách Nữ Đeo Chéo Đeo Vai Dáng Hộp Sang Trọng",
    "desc": "Túi xách phom hộp cứng cáp, khóa kim loại sáng bóng, quà tặng trang nhã mừng ngày phụ nữ.",
    "link": "https://shopee.vn/product/293308941/4554272497",
    "image": "https://cf.shopee.vn/file/vn-11134207-7r98o-lv0f1e2k3j4l5a",
    "shop_name": "Túi Xách Thời Trang",
    "occasion": "OCC_20_10",
    "season": "Thu",
    "price_vnd": 169000,
    "merchant_tier": 2
  },
  {
    "name": "Túi xách mini nữ đeo chéo đi chơi dạo phố",
    "desc": "Túi đeo chéo kích thước nhỏ gọn đựng vừa điện thoại và son phấn, đường may sắc nét tỉ mỉ.",
    "link": "https://shopee.vn/product/293308941/7369579003",
    "image": "https://cf.shopee.vn/file/vn-11134207-7r98o-lw9d8f7k6j5l4b",
    "shop_name": "Túi Xách Thời Trang",
    "occasion": "OCC_20_10",
    "season": "Thu",
    "price_vnd": 149000,
    "merchant_tier": 2
  },
  {
    "name": "Khuôn làm bánh trung thu lò xo 50g-100g đa dạng hoa văn",
    "desc": "Bộ khuôn dập bánh trung thu chất liệu nhựa ABS cao cấp an toàn thực phẩm, hoa văn truyền thống tinh xảo.",
    "link": "https://shopee.vn/product/45267870/5237669722",
    "image": "https://cf.shopee.vn/file/vn-11134207-7r98o-m09d8f7k6j5l4c",
    "shop_name": "Dụng Cụ Làm Bánh",
    "occasion": "OCC_TRUNG_THU",
    "season": "Thu",
    "price_vnd": 75000,
    "merchant_tier": 2
  },
  {
    "name": "Trà Ngũ Hắc Dưỡng Nhan Bổ Khí Huyết Vạn An",
    "desc": "Trà kết hợp mè đen, đậu đen, gạo lứt huyết rồng, dâu tằm sấy khô thanh lọc cơ thể và nuôi dưỡng mái tóc.",
    "link": "https://shopee.vn/product/226449086/8924593038",
    "image": "https://cf.shopee.vn/file/vn-11134207-7ra0g-m8z9x0vqlk5q88",
    "shop_name": "Trà Thảo Mộc Vạn An",
    "occasion": "OCC_TRUNG_THU",
    "season": "Thu",
    "price_vnd": 115000,
    "merchant_tier": 2
  },
  {
    "name": "Áo len tăm nữ cổ 3p siêu đẹp ấm áp mùa đông",
    "desc": "Áo len sợi dệt mềm mịn giữ nhiệt tốt, phong cách basic ấm áp cho mùa lễ Giáng Sinh và năm mới.",
    "link": "https://shopee.vn/product/18358096/4262470706",
    "image": "https://cf.shopee.vn/file/vn-11134207-7r98o-m11d8f7k6j5l4d",
    "shop_name": "Thời Trang Len Nữ",
    "occasion": "OCC_XMAS",
    "season": "Đông",
    "price_vnd": 129000,
    "merchant_tier": 2
  },
  {
    "name": "Socola hạnh nhân phủ socola sữa Beryl's trái tim hộp thiếc 80g - Gift boxTrái tim đỏ",
    "desc": "Socola Beryl's trái tim nhập khẩu Malaysia cao cấp, nhân hạt hạnh nhân giòn bùi bọc sô cô la sữa thơm ngon, thích hợp làm quà tặng Valentine và sinh nhật.",
    "link": "https://tiki.vn/socola-hanh-nhan-phu-socola-sua-beryl-s-trai-tim-hop-thiec-80g-gift-boxtrai-tim-do-p279325734.html?spid=279325735",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/de/d7/50/4a601b4bbd5fdca1796fe2c083f33687.JPG",
    "shop_name": "ANBINH STORE",
    "occasion": "OCC_VALENTINE",
    "season": "Xuân",
    "price_vnd": 179000,
    "merchant_tier": 2
  },
  {
    "name": "Bút ký viết gel vỏ hợp kim sơn màu đen điểm nhấn vàng Baoer 68",
    "desc": "Bút ký cao cấp kim loại cầm đầm tay, nét mực gel đều êm trơn tru, quà tặng thầy cô và sếp sang trọng.",
    "link": "https://tiki.vn/but-ky-viet-gel-vo-hop-kim-son-mau-den-diem-nhan-vang-baoer-68-p2868615.html?spid=2868617",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/f4/16/09/a1b8cf442da60c5ea2d8f95c5d0ba6e8.jpg",
    "shop_name": "Baoer Official",
    "occasion": "OCC_20_11",
    "season": "Thu",
    "price_vnd": 195000,
    "merchant_tier": 2
  },
  {
    "name": "Sổ tay của Người Thành Công - Sổ tay giúp thay thói quen đổi cuộc đời Fususu",
    "desc": "Sổ tay lập kế hoạch mục tiêu thiết kế khoa học, bìa da cao cấp, quà tặng ý nghĩa cho đồng nghiệp và học trò.",
    "link": "https://tiki.vn/so-tay-cua-nguoi-thanh-cong-so-tay-giup-thay-thoi-quen-doi-cuoc-doi-fususu-p10499639.html?spid=10499640",
    "image": "https://salt.tikicdn.com/cache/280x280/media/catalog/product/f/u/fususu_sotaythanhcong_bia.jpg",
    "shop_name": "Fususu Official",
    "occasion": "OCC_20_11",
    "season": "Thu",
    "price_vnd": 150000,
    "merchant_tier": 2
  },
  {
    "name": "Đồ chơi xếp hình Lego sáng tạo rèn luyện tư duy cho bé",
    "desc": "Bộ xếp hình lắp ráp nhiều chi tiết nhựa an toàn cho trẻ nhỏ thỏa sức phát triển trí tưởng tượng.",
    "link": "https://shopee.vn/product/89965307/1664739467",
    "image": "https://cf.shopee.vn/file/vn-11134207-7r98o-m12d8f7k6j5l4e",
    "shop_name": "Thế Giới Đồ Chơi",
    "occasion": "OCC_1_6",
    "season": "Hạ",
    "price_vnd": 120000,
    "merchant_tier": 2
  },
  {
    "name": "Bộ Đồ Chơi Mô Hình 12 Công Chúa Disney Xinh Xắn",
    "desc": "Mô hình công chúa nhiều màu sắc dễ thương, quà tặng bé gái nhân ngày Quốc tế Thiếu nhi.",
    "link": "https://shopee.vn/product/89965307/1591789914",
    "image": "https://cf.shopee.vn/file/vn-11134207-7r98o-m13d8f7k6j5l4f",
    "shop_name": "Thế Giới Đồ Chơi",
    "occasion": "OCC_1_6",
    "season": "Hạ",
    "price_vnd": 185000,
    "merchant_tier": 2
  },
  {
    "name": "Hoa tai móc câu bạc giá xinh phong cách thanh lịch",
    "desc": "Khuyên tai bạc sáng bóng thiết kế tối giản tinh tế, quà sinh nhật nhẹ nhàng đáng yêu cho bạn gái.",
    "link": "https://shopee.vn/product/37893728/1138507826",
    "image": "https://cf.shopee.vn/file/vn-11134207-7r98o-m14d8f7k6j5l4g",
    "shop_name": "Trang Sức Bạc Xinh",
    "occasion": "OCC_BIRTHDAY",
    "season": "Xuân",
    "price_vnd": 99000,
    "merchant_tier": 2
  }
] as const;

export const CURATED_PREMIUM_GIFTS = [
  {
    "name": "Hộp đựng quà tặng ONGTRE được làm từ tre cao cấp, sang trọng",
    "desc": "Hộp đựng quà tặng ONGTRE được làm từ tre cao cấp, sang trọng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/hop-dung-qua-tang-ongtre-duoc-lam-tu-tre-cao-cap-sang-trong-p212323694.html?spid=212323697",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/20/1b/3d/371fd40cafaa429408c3a22642001c76.jpg",
    "shop_name": "ONGTRE",
    "occasion": "OCC_TET",
    "season": "Xuân",
    "price_range": "300k - 1tr",
    "price_vnd": 600000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình",
      "Người lớn tuổi",
      "Đối tác / Khách hàng"
    ]
  },
  {
    "name": "Hạt Dẻ Cười Nhập Khẩu Cao Cấp Bổ Dưỡng Thương Hiệu SK FOÓD - Hũ 500G",
    "desc": "Hạt Dẻ Cười Nhập Khẩu Cao Cấp Bổ Dưỡng Thương Hiệu SK FOÓD - Hũ 500G chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/hat-de-cuoi-nhap-khau-cao-cap-bo-duong-thuong-hieu-sk-food-hu-500g-p72206482.html?spid=72206483",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/3f/3b/c2/aca08df175ef6a7b6be3424d9673c3c0.jpg",
    "shop_name": "SK FOOD",
    "occasion": "OCC_TET",
    "season": "Xuân",
    "price_range": "300k - 1tr",
    "price_vnd": 310000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình",
      "Người lớn tuổi",
      "Chung"
    ]
  },
  {
    "name": "NEW [ Combo 20 lọ] Nước Yến sào Khánh Hòa Sanest - Có đường",
    "desc": "NEW [ Combo 20 lọ] Nước Yến sào Khánh Hòa Sanest - Có đường chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/new-combo-20-lo-nuoc-yen-sao-khanh-hoa-sanest-21-co-duong-p276568886.html?spid=276568887",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/00/5c/cd/bedc1342c4851fb630983b52e1004d6d.jpg",
    "shop_name": "Sanest Khánh Hòa Store",
    "occasion": "OCC_TET",
    "season": "Xuân",
    "price_range": "300k - 1tr",
    "price_vnd": 896000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình",
      "Người lớn tuổi"
    ]
  },
  {
    "name": "Trà Olong hộp oval 100g Phúc Long",
    "desc": "Trà Olong hộp oval 100g Phúc Long chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/tra-olong-hop-oval-100g-phuc-long-p279296780.html?spid=279296781",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/2a/4f/36/3e75e10ab89863c9167e66254b7ae17a.png",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_TET",
    "season": "Xuân",
    "price_range": "300k - 1tr",
    "price_vnd": 308124,
    "merchant_tier": 1,
    "target_groups": [
      "Người lớn tuổi",
      "Sếp / Cấp trên"
    ]
  },
  {
    "name": "Bánh Quy Bơ Mayora Danisa Hộp 681G",
    "desc": "Bánh Quy Bơ Mayora Danisa Hộp 681G chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/banh-quy-bo-mayora-danisa-hop-681g-p279520713.html?spid=279520714",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/92/2c/e0/05876b8f30d8d1f85470c556058dc345.png",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_TET",
    "season": "Xuân",
    "price_range": "Dưới 300k",
    "price_vnd": 278000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình",
      "Chung"
    ]
  },
  {
    "name": "[Gift] Túi Mỹ Vị An Khang Đỏ",
    "desc": "[Gift] Túi Mỹ Vị An Khang Đỏ chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/gift-tui-my-vi-an-khang-do-p279659478.html?spid=279659479",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/14/8f/7d/935b761e2a53d5e6ae901efea8abb217.png",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_TET",
    "season": "Xuân",
    "price_range": "Dưới 300k",
    "price_vnd": 30000,
    "merchant_tier": 1,
    "target_groups": [
      "Đối tác / Khách hàng",
      "Gia đình"
    ]
  },
  {
    "name": "Rượu vang đỏ Saigon Export 750ml 13%",
    "desc": "Rượu vang đỏ Saigon Export 750ml 13% chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/ruou-vang-do-saigon-export-750ml-13-p199940812.html?spid=199940813",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/99/96/3c/0df659477ed4bc1b4effd74d5739d282.jpg",
    "shop_name": "Winemarket",
    "occasion": "OCC_TET",
    "season": "Xuân",
    "price_range": "Dưới 300k",
    "price_vnd": 116000,
    "merchant_tier": 1,
    "target_groups": [
      "Sếp / Cấp trên",
      "Đối tác / Khách hàng"
    ]
  },
  {
    "name": "1kg lạp xưởng tôm chất lượng đảm bảo an toàn thực phẩm",
    "desc": "1kg lạp xưởng tôm chất lượng đảm bảo an toàn thực phẩm chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/1kg-lap-xuong-tom-chat-luong-dam-bao-an-toan-thuc-pham-p126938099.html?spid=126938100",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/54/7b/c2/05895f7d307bfe9c087e319ce818edc7.jpg",
    "shop_name": "SK FOOD",
    "occasion": "OCC_TET",
    "season": "Xuân",
    "price_range": "Dưới 300k",
    "price_vnd": 260000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình",
      "Chung"
    ]
  },
  {
    "name": "Set quà tặng sang trọng, cao cấp giành cho bố mẹ, sếp nhân dịp lễ tết, ngày trọng đại",
    "desc": "Set quà tặng sang trọng, cao cấp giành cho bố mẹ, sếp nhân dịp lễ tết, ngày trọng đại chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/set-qua-tang-sang-trong-cao-cap-gianh-cho-bo-me-sep-nhan-dip-le-tet-ngay-trong-dai-p212323672.html?spid=212323676",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/b9/46/f7/09575ba6a2016bdfc79a0931a65b4fb4.jpg",
    "shop_name": "ONGTRE",
    "occasion": "OCC_TET",
    "season": "Xuân",
    "price_range": "Trên 1tr",
    "price_vnd": 2165000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình",
      "Đối tác / Khách hàng"
    ]
  },
  {
    "name": "Socola sữa Beryl's Tiramisu trái tim hộp thiếc 80g - Gift box trái tim hồng",
    "desc": "Socola sữa Beryl's Tiramisu trái tim hộp thiếc 80g - Gift box trái tim hồng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/socola-sua-beryl-s-tiramisu-trai-tim-hop-thiec-80g-gift-box-trai-tim-hong-p279325725.html?spid=279325726",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/8b/08/c6/31657543060502a78347274479b515cc.jpg",
    "shop_name": "ANBINH STORE",
    "occasion": "OCC_VALENTINE",
    "season": "Xuân",
    "price_range": "Dưới 300k",
    "price_vnd": 179000,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương"
    ]
  },
  {
    "name": "Son lì lâu trôi, mịn, tự nhiên chính hãng Mistine Pretty Me Semi Matte Lipstick 3.5g",
    "desc": "Son lì lâu trôi, mịn, tự nhiên chính hãng Mistine Pretty Me Semi Matte Lipstick 3.5g chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/son-li-lau-troi-min-tu-nhien-chinh-hang-mistine-pretty-me-semi-matte-lipstick-3-5g-p279817207.html?spid=279290150",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/6c/91/1a/496ff55ac153651759db4efbcb94d317.jpg",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_VALENTINE",
    "season": "Xuân",
    "price_range": "Dưới 300k",
    "price_vnd": 209000,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương",
      "Bản thân"
    ]
  },
  {
    "name": "Nước Hoa Nữ Chloé Love Story EDP 75ml",
    "desc": "Nước Hoa Nữ Chloé Love Story EDP 75ml chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/nuoc-hoa-nu-chloe-love-story-edp-75ml-p95469730.html?spid=95469731",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/e3/5a/99/7da06d15e22c157dd8bd1f67e719632e.jpg",
    "shop_name": "Mỹ Phẩm CD",
    "occasion": "OCC_VALENTINE",
    "season": "Xuân",
    "price_range": "Trên 1tr",
    "price_vnd": 2798000,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương"
    ]
  },
  {
    "name": "Vòng Tay Phong Thủy Nữ đá Azurite - Malachite  Thiên Nhiên AAAA Mix Bạc 925 Cho Mạng Hỏa Thổ, Bao Kiểm Định, Món Qùa Trang Sức Ý Nghĩa May Mắn Tài Lộc, VT003",
    "desc": "Vòng Tay Phong Thủy Nữ đá Azurite - Malachite  Thiên Nhiên AAAA Mix Bạc 925 Cho Mạng Hỏa Thổ, Bao Kiểm Định, Món Qùa Trang Sức Ý Nghĩa May Mắn Tài Lộc, VT003 chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/vong-tay-phong-thuy-nu-da-azurite-malachite-thien-nhien-aaaa-mix-bac-925-cho-mang-hoa-tho-bao-kiem-dinh-mon-qua-trang-suc-y-nghia-may-man-tai-loc-vt003-p56837527.html?spid=56837528",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/b6/e0/f9/b480aeb6949d9f04be7442a627a0dcd1.jpg",
    "shop_name": "Đá Phong Thủy Black Mount",
    "occasion": "OCC_VALENTINE",
    "season": "Xuân",
    "price_range": "Trên 1tr",
    "price_vnd": 2180000,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương"
    ]
  },
  {
    "name": "Nến ly vuông Elevation Yankee Candle size S",
    "desc": "Nến ly vuông Elevation Yankee Candle size S chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/nen-ly-vuong-elevation-yankee-candle-p116598592.html?spid=110937214",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/6f/9b/b2/4837d9a34f27469d7c4cf3b1f65b96b2.jpg",
    "shop_name": "Yankee Candle Official Store",
    "occasion": "OCC_VALENTINE",
    "season": "Xuân",
    "price_range": "300k - 1tr",
    "price_vnd": 329000,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương",
      "Bản thân"
    ]
  },
  {
    "name": "Gấu Bông Thỏ Trái Cây Siêu Mềm Mịn Siêu Đáng Yêu (25cm---->60cm) Vải Miniso 4 Chiều Mềm Mại Êm Ái, An Toàn Cho Người Sử Dụng",
    "desc": "Gấu Bông Thỏ Trái Cây Siêu Mềm Mịn Siêu Đáng Yêu (25cm---->60cm) Vải Miniso 4 Chiều Mềm Mại Êm Ái, An Toàn Cho Người Sử Dụng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/gau-bong-tho-trai-cay-sieu-mem-min-sieu-dang-yeu-25cm-60cm-vai-miniso-4-chieu-mem-mai-em-ai-an-toan-cho-nguoi-su-dung-p275845926.html?spid=275845930",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/76/53/9e/f145244bfcf4031340176404364c3854.jpg",
    "shop_name": "HƯNG THỊNH SHOP",
    "occasion": "OCC_VALENTINE",
    "season": "Xuân",
    "price_range": "Dưới 300k",
    "price_vnd": 69000,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương",
      "Bạn thân"
    ]
  },
  {
    "name": "Son dưỡng có màu hiệu chỉnh sắc môi Lipice Sheer Color",
    "desc": "Son dưỡng có màu hiệu chỉnh sắc môi Lipice Sheer Color chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/son-duong-co-mau-hieu-chinh-sac-moi-lipice-sheer-color-p272129158.html?spid=272129160",
    "image": "https://salt.tikicdn.com/cache/280x280/media/catalog/product/tmp/0a/8e/46/beeb45bf8be7a7b03633c9247aab2499.jpg",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_VALENTINE",
    "season": "Xuân",
    "price_range": "Dưới 300k",
    "price_vnd": 69000,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương",
      "Bản thân"
    ]
  },
  {
    "name": "Dây chuyền cỏ 4 lá may mắn đẹp ,  dây chuyền nữ",
    "desc": "Dây chuyền cỏ 4 lá may mắn đẹp ,  dây chuyền nữ chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/day-chuyen-co-4-la-may-man-dep-day-chuyen-nu-p276024280.html?spid=276024282",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/b0/d0/27/d0aea72732bacb8f886d43fc5d0a0ca2.jpg",
    "shop_name": "AUCOSTA",
    "occasion": "OCC_VALENTINE",
    "season": "Xuân",
    "price_range": "Dưới 300k",
    "price_vnd": 90000,
    "merchant_tier": 2,
    "target_groups": [
      "Người thương"
    ]
  },
  {
    "name": "Thức uống socola - Bột cacao nguyên chất vị truyền thống CACAOMI Original đặc sản Việt Nam làm quà biếu tặng hộp 217g",
    "desc": "Thức uống socola - Bột cacao nguyên chất vị truyền thống CACAOMI Original đặc sản Việt Nam làm quà biếu tặng hộp 217g chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/thuc-uong-socola-bot-cacao-nguyen-chat-vi-truyen-thong-cacaomi-original-dac-san-viet-nam-lam-qua-bieu-tang-hop-217g-p249203170.html?spid=249203173",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/cd/9d/1b/abbcd5c5c785169553f382a84066b3cb.jpg",
    "shop_name": "CACAO MI Official",
    "occasion": "OCC_VALENTINE",
    "season": "Xuân",
    "price_range": "Dưới 300k",
    "price_vnd": 170000,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương"
    ]
  },
  {
    "name": "Máy sấy tóc Panasonic EH-ND37-P645 - Sấy nhanh với hiệu quả tương đương 2000W - Chế độ chăm sóc da đầu, bảo vệ nhiệt - Hàng Chính hãng",
    "desc": "Máy sấy tóc Panasonic EH-ND37-P645 - Sấy nhanh với hiệu quả tương đương 2000W - Chế độ chăm sóc da đầu, bảo vệ nhiệt - Hàng Chính hãng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/may-say-toc-panasonic-eh-nd37-p645-say-nhanh-voi-hieu-qua-tuong-duong-2000w-che-do-cham-soc-da-dau-bao-ve-nhiet-hang-chinh-hang-p200962904.html?spid=270975141",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/5d/22/9d/cda49252008cb5396d50c16d27dccf32.png",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_8_3",
    "season": "Xuân",
    "price_range": "300k - 1tr",
    "price_vnd": 570000,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương",
      "Gia đình"
    ]
  },
  {
    "name": "Kem Dưỡng Phục Hồi Chống Lão Hoá Ban Đêm Sakura Restorative Night Cream (30g)",
    "desc": "Kem Dưỡng Phục Hồi Chống Lão Hoá Ban Đêm Sakura Restorative Night Cream (30g) chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/kem-duong-phuc-hoi-chong-lao-hoa-ban-dem-sakura-restorative-night-cream-30g-p11225910.html?spid=11225911",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/79/08/61/45f5172277d978d563a46fb78dbf3b78.jpg",
    "shop_name": "SAKURA BEAUTY OFFICIAL",
    "occasion": "OCC_8_3",
    "season": "Xuân",
    "price_range": "Trên 1tr",
    "price_vnd": 1513000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình",
      "Người lớn tuổi"
    ]
  },
  {
    "name": "Khăn choàng cổ lụa thời trang 02",
    "desc": "Khăn choàng cổ lụa thời trang 02 chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/khan-choang-co-lua-thoi-trang-02-p4598721.html?spid=4598723",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/6d/f1/fe/7f3e108c7f54986ceb7cf748f3dd3721.jpg",
    "shop_name": "MISA Shop",
    "occasion": "OCC_8_3",
    "season": "Xuân",
    "price_range": "Dưới 300k",
    "price_vnd": 210000,
    "merchant_tier": 1,
    "target_groups": [
      "Người lớn tuổi",
      "Gia đình"
    ]
  },
  {
    "name": "Máy rửa mặt sóng âm Doco B01",
    "desc": "Máy rửa mặt sóng âm Doco B01 chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/may-rua-mat-song-am-doco-b01-p58954462.html?spid=95180012",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/b9/69/1a/286777ea819a503b97647ebd187ed205.jpg",
    "shop_name": "ĐIỆN MÁY HTG",
    "occasion": "OCC_8_3",
    "season": "Xuân",
    "price_range": "300k - 1tr",
    "price_vnd": 320000,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương",
      "Bản thân"
    ]
  },
  {
    "name": "Bộ Cọ Trang Điểm 11 Món, Bộ Cọ Makeup Cao cấp Chuyên Nghiệp HIADATI - Tặng Kèm Túi",
    "desc": "Bộ Cọ Trang Điểm 11 Món, Bộ Cọ Makeup Cao cấp Chuyên Nghiệp HIADATI - Tặng Kèm Túi chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/bo-co-trang-die-m-11-mon-bo-co-makeup-cao-ca-p-chuyen-nghiep-hiadati-tang-kem-tui-p279212538.html?spid=279212539",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/dc/3b/a8/e3ab078139d2776ee88cebc66a87c47f.jpg",
    "shop_name": "HIDATI SHOP",
    "occasion": "OCC_8_3",
    "season": "Xuân",
    "price_range": "Dưới 300k",
    "price_vnd": 120000,
    "merchant_tier": 1,
    "target_groups": [
      "Bạn thân",
      "Đồng nghiệp"
    ]
  },
  {
    "name": "Hoa Hồng Sáp Thơm (Mẫu Màu Giao Ngẫu Nhiên)",
    "desc": "Hoa Hồng Sáp Thơm (Mẫu Màu Giao Ngẫu Nhiên) chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/hoa-hong-sap-thom-mau-mau-giao-ngau-nhien-p279512263.html?spid=279512264",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/f7/53/6e/f6348c1ae34f7bb009fe7bc71f9ccd58.jpg",
    "shop_name": "Nhà sách Fahasa",
    "occasion": "OCC_8_3",
    "season": "Xuân",
    "price_range": "Dưới 300k",
    "price_vnd": 32600,
    "merchant_tier": 1,
    "target_groups": [
      "Đồng nghiệp",
      "Bạn thân"
    ]
  },
  {
    "name": "Nước hoa nữ Le Désir de Kelly",
    "desc": "Nước hoa nữ Le Désir de Kelly chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/nuoc-hoa-nu-le-desir-de-kelly-p6922481.html?spid=6922483",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/4e/33/f7/2a29d4a9d3311fadd65fb842ab12b84f.jpg",
    "shop_name": "Kelly Couronne",
    "occasion": "OCC_8_3",
    "season": "Xuân",
    "price_range": "Trên 1tr",
    "price_vnd": 2860000,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương",
      "Bản thân"
    ]
  },
  {
    "name": "Kem Dưỡng Ẩm Da Làm Trắng Da Phục Hồi Và Chống Lão Hóa Cấp Độ Tế Bào Từ Collagen Tươi Pháp 50gr Ceranee",
    "desc": "Kem Dưỡng Ẩm Da Làm Trắng Da Phục Hồi Và Chống Lão Hóa Cấp Độ Tế Bào Từ Collagen Tươi Pháp 50gr Ceranee chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/kem-duong-am-da-lam-trang-da-phuc-hoi-va-chong-lao-hoa-cap-do-te-bao-tu-collagen-tuoi-phap-50gr-ceranee-p183050826.html?spid=183050827",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/64/3a/f6/7c27131107bd76b5f1df8f9260ab0ba2.png",
    "shop_name": "Ceranee Official Store",
    "occasion": "OCC_8_3",
    "season": "Xuân",
    "price_range": "300k - 1tr",
    "price_vnd": 780000,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương",
      "Bản thân"
    ]
  },
  {
    "name": "Máy uốn tóc làm xoăn tự động lớp phủ gốm sứ bảo vệ tóc khi tạo kiểu đường kính 32mm - Hàng nhập khẩu",
    "desc": "Máy uốn tóc làm xoăn tự động lớp phủ gốm sứ bảo vệ tóc khi tạo kiểu đường kính 32mm - Hàng nhập khẩu chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/may-uon-toc-lam-xoan-ep-thang-tu-dong-lop-phu-gom-su-bao-ve-toc-khi-tao-kieu-duong-kinh-32mm-p276951277.html?spid=276951298",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/cc/07/4d/212adabe3b529ad828c8690f8929a22c.jpeg",
    "shop_name": "Thebeauty",
    "occasion": "OCC_8_3",
    "season": "Xuân",
    "price_range": "Dưới 300k",
    "price_vnd": 179000,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương",
      "Bản thân"
    ]
  },
  {
    "name": "Nồi Chiên Không Dầu BlueStone AFB-5886 9 Lít 1800W - Hàng chính hãng",
    "desc": "Nồi Chiên Không Dầu BlueStone AFB-5886 9 Lít 1800W - Hàng chính hãng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/noi-chien-khong-dau-bluestone-afb-5886-9-lit-1800w-hang-chinh-hang-p279531039.html?spid=279531040",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/d7/dd/a9/75d81cf4bebdf9c4134c7fa7a41f3f41.png",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_20_10",
    "season": "Thu",
    "price_range": "Trên 1tr",
    "price_vnd": 1749000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình"
    ]
  },
  {
    "name": "Chảo chiên chống dính đáy từ Tefal So Chef 24cm, dùng cho mọi loại bếp- Hàng chính hãng",
    "desc": "Chảo chiên chống dính đáy từ Tefal So Chef 24cm, dùng cho mọi loại bếp- Hàng chính hãng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/chao-chien-chong-dinh-day-tu-tefal-so-chef-g1350496-24cm-cong-nghe-thermor-spot-canh-bao-nhiet-hang-chinh-hang-p54622680.html?spid=177665415",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/30/8e/8f/dbdfcf9f08f8dabbea743d133263166f.jpg",
    "shop_name": "AM MART",
    "occasion": "OCC_20_10",
    "season": "Thu",
    "price_range": "300k - 1tr",
    "price_vnd": 399000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình"
    ]
  },
  {
    "name": "Bình giữ nhiệt LocknLock Metro Drive LHC4277S 650ml - Kèm ống hút và cọ rửa",
    "desc": "Bình giữ nhiệt LocknLock Metro Drive LHC4277S 650ml - Kèm ống hút và cọ rửa chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/binh-giu-nhiet-locknlock-metro-drive-lhc4277s-650ml-kem-ong-hut-va-co-rua-p180378151.html?spid=180378153",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/4e/03/1e/1a8945c8569e1f16291c78b1a6e8fa03.jpg",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_20_10",
    "season": "Thu",
    "price_range": "300k - 1tr",
    "price_vnd": 342720,
    "merchant_tier": 1,
    "target_groups": [
      "Đồng nghiệp",
      "Bạn thân"
    ]
  },
  {
    "name": "Máy ép chậm trái cây nguyên quả Hàng chính hãng",
    "desc": "Máy ép chậm trái cây nguyên quả Hàng chính hãng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/may-ep-cham-trai-cay-nguyen-qua-hang-chinh-hang-p275853866.html?spid=275853867",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/b6/25/7a/b3e418f9657622b0047ac4e9a39815f0.jpg",
    "shop_name": "Minhlam Store",
    "occasion": "OCC_20_10",
    "season": "Thu",
    "price_range": "300k - 1tr",
    "price_vnd": 950000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình"
    ]
  },
  {
    "name": "Bộ Hộp Cơm Giữ Nhiệt Hút Chân Không Lock&Lock NVY-4 - LHC8052S01",
    "desc": "Bộ Hộp Cơm Giữ Nhiệt Hút Chân Không Lock&Lock NVY-4 - LHC8052S01 chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/bo-hop-com-giu-nhiet-hut-chan-khong-lock-lock-nvy-4-lhc8052s01-p202805930.html?spid=202805931",
    "image": "https://salt.tikicdn.com/cache/280x280/media/catalog/producttmp/04/82/bd/c8e51a26427c2487d26b5c0809f8184a.jpg",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_20_10",
    "season": "Thu",
    "price_range": "Trên 1tr",
    "price_vnd": 1103740,
    "merchant_tier": 1,
    "target_groups": [
      "Đồng nghiệp",
      "Bản thân"
    ]
  },
  {
    "name": "Bộ ấm chén pha trà gốm sứ men hỏa tiến - ANTH690",
    "desc": "Bộ ấm chén pha trà gốm sứ men hỏa tiến - ANTH690 chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/bo-am-chen-pha-tra-gom-su-men-hoa-tien-anth690-p92905031.html?spid=92905035",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/42/ed/67/8b63f7b09ac4f66d30c6cc7062874528.jpg",
    "shop_name": "GD Anh Nguyen",
    "occasion": "OCC_20_10",
    "season": "Thu",
    "price_range": "300k - 1tr",
    "price_vnd": 688850,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình",
      "Người lớn tuổi"
    ]
  },
  {
    "name": "Máy massage cổ và vai gáy điều khiển bằng giọng nói không dây công nghệ SHIATSUTALK ( chuyên nghiệp) dùng pin sạc NMS-675H",
    "desc": "Máy massage cổ và vai gáy điều khiển bằng giọng nói không dây công nghệ SHIATSUTALK ( chuyên nghiệp) dùng pin sạc NMS-675H chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/may-massage-co-va-vai-gay-dieu-khien-bang-giong-noi-khong-day-cong-nghe-shiatsutalk-chuyen-nghiep-dung-pin-sac-nms-675h-p276181084.html?spid=276181085",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/e8/8d/2f/c25e7bec8149c4f087a4ce48d87953d5.jpg",
    "shop_name": "DỤNG CỤ Y TẾ SỨC KHỎE DRVIET",
    "occasion": "OCC_20_10",
    "season": "Thu",
    "price_range": "Trên 1tr",
    "price_vnd": 4150000,
    "merchant_tier": 1,
    "target_groups": [
      "Người lớn tuổi",
      "Gia đình"
    ]
  },
  {
    "name": "[Hàng Chính Hãng] Nồi cơm điện cao tần 1.5L Sunhouse Mama SHD8955",
    "desc": "[Hàng Chính Hãng] Nồi cơm điện cao tần 1.5L Sunhouse Mama SHD8955 chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/no-i-com-die-n-cao-ta-n-1-5l-sunhouse-mama-shd8955-p199539914.html?spid=199539916",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/c5/66/ff/a68c6b46678f22ea9b1d56bd05873019.jpg",
    "shop_name": "LYTY SHOP",
    "occasion": "OCC_20_10",
    "season": "Thu",
    "price_range": "Trên 1tr",
    "price_vnd": 2560000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình"
    ]
  },
  {
    "name": "bộ bát đĩa bộ đồ ăn gốm sứ Bát Tràng cao cấp men kem hoạ tiết sen set HD001",
    "desc": "bộ bát đĩa bộ đồ ăn gốm sứ Bát Tràng cao cấp men kem hoạ tiết sen set HD001 chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/bo-bat-dia-bo-do-an-gom-su-bat-trang-cao-cap-men-kem-hoa-tiet-sen-set-hd001-p92086647.html?spid=97790132",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/ca/02/5d/002da814105676298487de76fa79f8bd.jpg",
    "shop_name": "Bát Tràng Ceramic",
    "occasion": "OCC_20_10",
    "season": "Thu",
    "price_range": "Trên 1tr",
    "price_vnd": 1150000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình",
      "Người lớn tuổi"
    ]
  },
  {
    "name": "Sách Hộp quà Trung thu: Du hành lên cung Trăng",
    "desc": "Sách Hộp quà Trung thu: Du hành lên cung Trăng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/sach-hop-qua-trung-thu-du-hanh-len-cung-trang-p271312151.html?spid=271312152",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/d0/8c/60/19c9604bbb07c7760a0faeb8dad113a5.jpg",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_TRUNG_THU",
    "season": "Thu",
    "price_range": "Dưới 300k",
    "price_vnd": 179300,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình",
      "Đối tác / Khách hàng"
    ]
  },
  {
    "name": "Trà xanh Thái Nguyên 200g Phúc Long",
    "desc": "Trà xanh Thái Nguyên 200g Phúc Long chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/tra-xanh-thai-nguyen-200g-phuc-long-p279296736.html?spid=279296737",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/6e/d1/4b/46a5d40f59d9e2fcd7e3619753435c45.png",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_TRUNG_THU",
    "season": "Thu",
    "price_range": "Dưới 300k",
    "price_vnd": 120528,
    "merchant_tier": 1,
    "target_groups": [
      "Người lớn tuổi",
      "Sếp / Cấp trên"
    ]
  },
  {
    "name": "Bánh Pía Đậu Xanh Sầu Riêng 250g (hộp 4c) Tân Phúc Khánh",
    "desc": "Bánh Pía Đậu Xanh Sầu Riêng 250g (hộp 4c) Tân Phúc Khánh chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/banh-pia-dau-xanh-sau-rieng-250g-hop-4c-tan-phuc-khanh-p270985252.html?spid=270985253",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/3f/60/04/92b63f061ed57c2f2054698df0099c69.jpg",
    "shop_name": "VietTin Mart Official",
    "occasion": "OCC_TRUNG_THU",
    "season": "Thu",
    "price_range": "Dưới 300k",
    "price_vnd": 38900,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình",
      "Chung"
    ]
  },
  {
    "name": "Hạt sen sấy khô - 1kg",
    "desc": "Hạt sen sấy khô - 1kg chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/hat-sen-say-kho-1kg-p53087084.html?spid=263679997",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/5b/b4/80/4ea453fa986ee081d670acdd7c4d109e.png",
    "shop_name": "Nông Sản Hữu Cơ Tuệ Tâm",
    "occasion": "OCC_TRUNG_THU",
    "season": "Thu",
    "price_range": "Dưới 300k",
    "price_vnd": 249000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình",
      "Người lớn tuổi"
    ]
  },
  {
    "name": "Bộ ấm chén tử sa vại khắc hoa Sen gốm sứ Bát Tràng (bộ bình uống trà, bình trà)",
    "desc": "Bộ ấm chén tử sa vại khắc hoa Sen gốm sứ Bát Tràng (bộ bình uống trà, bình trà) chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/bo-am-chen-tu-sa-vai-khac-hoa-sen-gom-su-bat-trang-bo-binh-uong-tra-binh-tra-p13687562.html?spid=17515168",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/52/45/e2/a0d273e84eacbac9e69b4579b9e7f804.jpg",
    "shop_name": "Gốm sứ Gia Hưng Bát tràng",
    "occasion": "OCC_TRUNG_THU",
    "season": "Thu",
    "price_range": "300k - 1tr",
    "price_vnd": 620000,
    "merchant_tier": 1,
    "target_groups": [
      "Người lớn tuổi",
      "Sếp / Cấp trên"
    ]
  },
  {
    "name": "Lồng đèn trung thu con sứa phát sáng đồ chơi trung thu hot 2023 sẵn đèn và pin cho bé, quà tặng trung thu",
    "desc": "Lồng đèn trung thu con sứa phát sáng đồ chơi trung thu hot 2023 sẵn đèn và pin cho bé, quà tặng trung thu chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/long-den-trung-thu-con-sua-phat-sang-do-choi-trung-thu-hot-2023-san-den-va-pin-cho-be-qua-tang-trung-thu-p271289208.html?spid=276981475",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/5b/0c/f9/0261605293b45f00629ea96fd463a433.jpg",
    "shop_name": "HAPPY KIDS Shop đồ chơi cho bé",
    "occasion": "OCC_TRUNG_THU",
    "season": "Thu",
    "price_range": "Dưới 300k",
    "price_vnd": 25000,
    "merchant_tier": 2,
    "target_groups": [
      "Trẻ em"
    ]
  },
  {
    "name": "Combo 3 hộp Trà Xanh Hữu Cơ shan tuyết cổ thụ (Trà Búp)",
    "desc": "Combo 3 hộp Trà Xanh Hữu Cơ shan tuyết cổ thụ (Trà Búp) chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/combo-3-hop-tra-xanh-huu-co-shan-tuyet-co-thu-tra-bup-p8348269.html?spid=8348270",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/2e/16/63/ae677128e7b85db01695d5a302d0b3b1.jpg",
    "shop_name": "Trà Organic VHerbs",
    "occasion": "OCC_TRUNG_THU",
    "season": "Thu",
    "price_range": "300k - 1tr",
    "price_vnd": 452000,
    "merchant_tier": 1,
    "target_groups": [
      "Sếp / Cấp trên",
      "Người lớn tuổi"
    ]
  },
  {
    "name": "Trà Hoa Cúc Chamomile Nguyên Bông Hữu Cơ Dary Natury 25g",
    "desc": "Trà Hoa Cúc Chamomile Nguyên Bông Hữu Cơ Dary Natury 25g chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/tra-hoa-cuc-chamomile-nguyen-bong-huu-co-dary-natury-25g-p33189226.html?spid=33189227",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/85/5b/29/753765a3256d1ece88d4b7edccfb1719.jpg",
    "shop_name": "May Organic",
    "occasion": "OCC_TRUNG_THU",
    "season": "Thu",
    "price_range": "Dưới 300k",
    "price_vnd": 105000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình",
      "Bản thân"
    ]
  },
  {
    "name": "Trung Nguyên Legend - Hộp Quà Tặng Cà Phê Sáng Tạo 8 - Bộ Quà Tặng Giàu Có",
    "desc": "Trung Nguyên Legend - Hộp Quà Tặng Cà Phê Sáng Tạo 8 - Bộ Quà Tặng Giàu Có chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/trung-nguyen-legend-hop-qua-tang-ca-phe-sang-tao-8-bo-qua-tang-giau-co-p207854178.html?spid=207854179",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/12/42/2e/52a2d060e4de314ba9d8592e51536d3f.jpg",
    "shop_name": "Trung Nguyên Legend",
    "occasion": "OCC_TRUNG_THU",
    "season": "Thu",
    "price_range": "300k - 1tr",
    "price_vnd": 573000,
    "merchant_tier": 1,
    "target_groups": [
      "Đối tác / Khách hàng",
      "Gia đình"
    ]
  },
  {
    "name": "Cây Thông Noel Để Bàn Mini - Trang Trí Giáng Sinh - Chaang Chiia LB-MN-4",
    "desc": "Cây Thông Noel Để Bàn Mini - Trang Trí Giáng Sinh - Chaang Chiia LB-MN-4 chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/cay-thong-noel-de-ban-mini-trang-tri-giang-sinh-chaang-chiia-lb-mn-4-p279841746.html?spid=279841747",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/45/95/d0/d11cd17944bf23c3b7ed6bafc9487bf2.jpg",
    "shop_name": "Nhà sách Fahasa",
    "occasion": "OCC_XMAS",
    "season": "Đông",
    "price_range": "Dưới 300k",
    "price_vnd": 80000,
    "merchant_tier": 1,
    "target_groups": [
      "Đồng nghiệp",
      "Bạn thân"
    ]
  },
  {
    "name": "Khăn choàng len nữ quàng cổ giữ ấm chống rét lạnh tặng kèm nón mũ len y hình dona21102513",
    "desc": "Khăn choàng len nữ quàng cổ giữ ấm chống rét lạnh tặng kèm nón mũ len y hình dona21102513 chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/khan-choang-len-nu-quang-co-giu-am-chong-ret-lanh-tang-kem-non-mu-len-y-hinh-dona21102513-p134330055.html?spid=134330057",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/89/16/b4/f3b8267c9735ab6f054561b2d73414f1.jpg",
    "shop_name": "DONA Thời Trang",
    "occasion": "OCC_XMAS",
    "season": "Đông",
    "price_range": "Dưới 300k",
    "price_vnd": 179000,
    "merchant_tier": 2,
    "target_groups": [
      "Người thương",
      "Bạn thân"
    ]
  },
  {
    "name": "Hũ nến thơm Miss Candle NQM3414 Cinnamon (Hương quế)",
    "desc": "Hũ nến thơm Miss Candle NQM3414 Cinnamon (Hương quế) chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/hu-nen-thom-miss-candle-nqm3414-cinnamon-huong-que-p73601485.html?spid=73601486",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/90/8d/8c/806c08493f3757895164a3c6965af419.jpg",
    "shop_name": "Siêu Thị Nến",
    "occasion": "OCC_XMAS",
    "season": "Đông",
    "price_range": "Dưới 300k",
    "price_vnd": 165000,
    "merchant_tier": 1,
    "target_groups": [
      "Bản thân",
      "Người thương"
    ]
  },
  {
    "name": "Bộ Ống Đựng Đũa Sứ Đựng Đũa, Thìa, Muỗng Cao Cấp Kèm Khung Thép Xuất Nhật- Sang Trọng - Hàng Loại 1 - Chính Hãng MINIIN",
    "desc": "Bộ Ống Đựng Đũa Sứ Đựng Đũa, Thìa, Muỗng Cao Cấp Kèm Khung Thép Xuất Nhật- Sang Trọng - Hàng Loại 1 - Chính Hãng MINIIN chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/bo-ong-dung-dua-su-dung-dua-thia-muong-cao-cap-kem-khung-thep-xuat-nhat-sang-trong-hang-loai-1-chinh-hang-miniin-p150845682.html?spid=150845684",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/18/ce/aa/79aeb0c3a3d764ebd701cd02c7c3c86c.jpeg",
    "shop_name": "Smarthome29",
    "occasion": "OCC_XMAS",
    "season": "Đông",
    "price_range": "Dưới 300k",
    "price_vnd": 208000,
    "merchant_tier": 1,
    "target_groups": [
      "Đồng nghiệp",
      "Bạn thân"
    ]
  },
  {
    "name": "Bánh quy bơ cao cấp Bourbon Torte Cookies hộp thiếc 310gr",
    "desc": "Bánh quy bơ cao cấp Bourbon Torte Cookies hộp thiếc 310gr chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/banh-quy-bo-cao-cap-bourbon-torte-cookies-hop-thiec-310gr-p208013836.html?spid=252567127",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/b5/84/74/8daf538e2f9cea4f106e4728d13218ef.jpg",
    "shop_name": "QUÝ KHANG MART",
    "occasion": "OCC_XMAS",
    "season": "Đông",
    "price_range": "Dưới 300k",
    "price_vnd": 239000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình",
      "Chung"
    ]
  },
  {
    "name": "Dây Đèn Nháy LED Đom Đóm Trang Trí 2M/5M/10M Vàng Nắng/Nhiều Màu Cao Cấp - Nguồn điện Pin AAA - Dây Bóng Đèn Trang Trí Noel Lễ Tết Bền, Đẹp, Tinh Tế, Sang Trọng - Chính Hãng Vinbuy",
    "desc": "Dây Đèn Nháy LED Đom Đóm Trang Trí 2M/5M/10M Vàng Nắng/Nhiều Màu Cao Cấp - Nguồn điện Pin AAA - Dây Bóng Đèn Trang Trí Noel Lễ Tết Bền, Đẹp, Tinh Tế, Sang Trọng - Chính Hãng Vinbuy chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/day-den-nhay-led-dom-dom-trang-tri-2m-5m-10m-vang-nang-nhieu-mau-cao-cap-nguon-dien-pin-aaa-day-bong-den-trang-tri-noel-le-tet-ben-dep-tinh-te-sang-trong-chinh-hang-vinbuy-p71961572.html?spid=71961576",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/10/cf/7f/f709d1a50e086a2d21886df2857d2035.jpg",
    "shop_name": "VinBuy",
    "occasion": "OCC_XMAS",
    "season": "Đông",
    "price_range": "Dưới 300k",
    "price_vnd": 59000,
    "merchant_tier": 1,
    "target_groups": [
      "Bản thân",
      "Bạn thân"
    ]
  },
  {
    "name": "Áo len dệt kim không tay thời trang cho nữ",
    "desc": "Áo len dệt kim không tay thời trang cho nữ chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/ao-len-det-kim-khong-tay-thoi-trang-cho-nu-p277181229.html?spid=277181230",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/eb/30/f1/cec000200a4426c5f1170dd965b9f585.jpg",
    "shop_name": "CECE STORE",
    "occasion": "OCC_XMAS",
    "season": "Đông",
    "price_range": "Dưới 300k",
    "price_vnd": 265000,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương",
      "Gia đình"
    ]
  },
  {
    "name": "Đèn Gỗ Trang Trí Giáng Sinh - Bách Mộc - Hộp Quà Cây Thông",
    "desc": "Đèn Gỗ Trang Trí Giáng Sinh - Bách Mộc - Hộp Quà Cây Thông chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/den-go-trang-tri-giang-sinh-bach-moc-hop-qua-cay-thong-p278837007.html?spid=278837008",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/a3/75/f6/fc4dde26cad4fbf2b182b15a49d03611.jpg",
    "shop_name": "Nhà sách Fahasa",
    "occasion": "OCC_XMAS",
    "season": "Đông",
    "price_range": "Dưới 300k",
    "price_vnd": 85500,
    "merchant_tier": 1,
    "target_groups": [
      "Bạn bè",
      "Đồng nghiệp"
    ]
  },
  {
    "name": "Bút Ký Cao Cấp Pentel Kèm Hộp K611B-C",
    "desc": "Bút Ký Cao Cấp Pentel Kèm Hộp K611B-C chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/but-ky-cao-cap-pentel-kem-hop-k611b-c-p48282621.html?spid=48282622",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/ff/92/32/af724a7a2d2b22e733125e60460b6754.jpg",
    "shop_name": "Nhà sách Fahasa",
    "occasion": "OCC_20_11",
    "season": "Thu",
    "price_range": "300k - 1tr",
    "price_vnd": 494700,
    "merchant_tier": 1,
    "target_groups": [
      "Sếp / Cấp trên",
      "Người lớn tuổi"
    ]
  },
  {
    "name": "Sổ Tay Ghi Chép Bìa Da Cao Cấp 192 224 Trang 96 112 Tờ 80gsm Deli - Chống Nước Làm Quà Tặng Sang Trọng Phù Hợp Học Sinh Văn Phòng Sổ Kế Hoạch Planner - SZ044 SZ047",
    "desc": "Sổ Tay Ghi Chép Bìa Da Cao Cấp 192 224 Trang 96 112 Tờ 80gsm Deli - Chống Nước Làm Quà Tặng Sang Trọng Phù Hợp Học Sinh Văn Phòng Sổ Kế Hoạch Planner - SZ044 SZ047 chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/so-tay-ghi-chep-bia-da-cao-cap-deli-192-224-trang-96-112-to-80gsm-chong-nuoc-lam-qua-tang-sang-trong-p252162514.html?spid=252162530",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/c5/22/9d/030dc7197a5c2e941189939c937b6d42.jpg",
    "shop_name": "Deli Official Store",
    "occasion": "OCC_20_11",
    "season": "Thu",
    "price_range": "Dưới 300k",
    "price_vnd": 147000,
    "merchant_tier": 1,
    "target_groups": [
      "Đồng nghiệp",
      "Sếp / Cấp trên"
    ]
  },
  {
    "name": "Túi xách nam da bò công sở cao cấp",
    "desc": "Túi xách nam da bò công sở cao cấp chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/tui-xach-nam-da-bo-cong-so-cao-cap-p52195323.html?spid=52195324",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/c0/74/30/753a70435e978ac2291689eaf18f9069.PNG",
    "shop_name": "Ananshop688",
    "occasion": "OCC_20_11",
    "season": "Thu",
    "price_range": "300k - 1tr",
    "price_vnd": 598000,
    "merchant_tier": 1,
    "target_groups": [
      "Sếp / Cấp trên",
      "Đồng nghiệp"
    ]
  },
  {
    "name": "[CHỌN MẪU]-Khăn Lụa Vuông Cao Cấp 70x70 cm -Khăn quàng cổ - khăn turban - khăn bandana",
    "desc": "[CHỌN MẪU]-Khăn Lụa Vuông Cao Cấp 70x70 cm -Khăn quàng cổ - khăn turban - khăn bandana chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/chon-mau-khan-lua-vuong-cao-cap-70x70-cm-khan-quang-co-khan-turban-khan-bandana-p261963528.html?spid=261963532",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/9f/71/de/e3bbb1401a9ab2c42c4881c8725d2abc.png",
    "shop_name": "SOTAGO",
    "occasion": "OCC_20_11",
    "season": "Thu",
    "price_range": "Dưới 300k",
    "price_vnd": 69000,
    "merchant_tier": 1,
    "target_groups": [
      "Người lớn tuổi",
      "Gia đình"
    ]
  },
  {
    "name": "Bình Giữ Nhiệt Lock&Lock Feather Light LHC4131BKB (450ml)",
    "desc": "Bình Giữ Nhiệt Lock&Lock Feather Light LHC4131BKB (450ml) chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/binh-giu-nhiet-lock-lock-feather-light-lhc4131-450ml-p2153235.html?spid=2130489",
    "image": "https://salt.tikicdn.com/cache/280x280/media/catalog/producttmp/c2/d4/fd/96e1ef32da487450aaecf471a4c779ff.jpg",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_20_11",
    "season": "Thu",
    "price_range": "300k - 1tr",
    "price_vnd": 371780,
    "merchant_tier": 1,
    "target_groups": [
      "Đồng nghiệp",
      "Chung"
    ]
  },
  {
    "name": "Trà Xanh Tân Cương Thái Nguyên Khánh Nga 100g / Trà Nõn Tôm",
    "desc": "Trà Xanh Tân Cương Thái Nguyên Khánh Nga 100g / Trà Nõn Tôm chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/tra-xanh-thuong-hang-tan-cuong-thai-nguyen-khanh-nga-100g-p50411237.html?spid=50411241",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/6f/b8/11/548e421325688fd41ba27a558b1cdf3a.jpg",
    "shop_name": "Trà và Mật Ong Khánh Nga",
    "occasion": "OCC_20_11",
    "season": "Thu",
    "price_range": "Dưới 300k",
    "price_vnd": 66000,
    "merchant_tier": 1,
    "target_groups": [
      "Người lớn tuổi",
      "Sếp / Cấp trên"
    ]
  },
  {
    "name": "Bút mài thầy Ánh 056",
    "desc": "Bút mài thầy Ánh 056 chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/but-mai-thay-anh-056-p14260801.html?spid=14260802",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/89/f7/fe/b9426b3d6c9dd078592e5c822b0639f6.jpg",
    "shop_name": "Cửa Hàng Bút Mài Thầy Ánh",
    "occasion": "OCC_20_11",
    "season": "Thu",
    "price_range": "Dưới 300k",
    "price_vnd": 19000,
    "merchant_tier": 1,
    "target_groups": [
      "Sếp / Cấp trên",
      "Người lớn tuổi"
    ]
  },
  {
    "name": "Bộ ấm trà men hỏa biến đen vẽ sen vàng 24k gốm sứ Bát Tràng cao cấp",
    "desc": "Bộ ấm trà men hỏa biến đen vẽ sen vàng 24k gốm sứ Bát Tràng cao cấp chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/bo-am-tra-men-hoa-bien-den-ve-sen-vang-24k-gom-su-bat-trang-cao-cap-p125042207.html?spid=125042215",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/4a/c9/db/bee1e51c99ce4d69edab9583f263f36c.jpg",
    "shop_name": "Tiệm gốm nhà Bo",
    "occasion": "OCC_20_11",
    "season": "Thu",
    "price_range": "300k - 1tr",
    "price_vnd": 650000,
    "merchant_tier": 1,
    "target_groups": [
      "Người lớn tuổi",
      "Gia đình"
    ]
  },
  {
    "name": "Bình hoa vẽ phong cảnh gốm sứ Bát Tràng",
    "desc": "Bình hoa vẽ phong cảnh gốm sứ Bát Tràng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/binh-hoa-ve-phong-canh-gom-su-bat-trang-p55003592.html?spid=59519116",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/c5/3b/35/9a55df8a2aa0f5125d13346892f86b80.jpg",
    "shop_name": "Cửa hàng gốm sứ Bát Tràng",
    "occasion": "OCC_20_11",
    "season": "Thu",
    "price_range": "300k - 1tr",
    "price_vnd": 320000,
    "merchant_tier": 2,
    "target_groups": [
      "Người lớn tuổi",
      "Gia đình"
    ]
  },
  {
    "name": "Đồ Chơi Lắp Ráp LEGO DUPLO Bộ Động Vật Cân Bằng Đầu Tiên Của Bé 10884 ( 15 Chi tiết)",
    "desc": "Đồ Chơi Lắp Ráp LEGO DUPLO Bộ Động Vật Cân Bằng Đầu Tiên Của Bé 10884 ( 15 Chi tiết) chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/do-choi-lap-rap-lego-duplo-bo-dong-vat-can-bang-dau-tien-cua-be-10884-15-chi-tiet-p19903853.html?spid=19903854",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/b5/b4/d8/1e0db851b61998a7e3ebcbee192af336.png",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_1_6",
    "season": "Hạ",
    "price_range": "300k - 1tr",
    "price_vnd": 589000,
    "merchant_tier": 1,
    "target_groups": [
      "Trẻ em"
    ]
  },
  {
    "name": "Xe Ô Tô Điều Khiển Từ Xa, Xe Ô Tô Biến Hình Thành Robot, Đồ Chơi Thông Minh, Đồ Chơi Trẻ Em HT SYS",
    "desc": "Xe Ô Tô Điều Khiển Từ Xa, Xe Ô Tô Biến Hình Thành Robot, Đồ Chơi Thông Minh, Đồ Chơi Trẻ Em HT SYS chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/xe-o-to-dieu-khien-tu-xa-xe-o-to-bien-hinh-thanh-robot-do-choi-thong-minh-do-choi-tre-em-ht-sys-p277986228.html?spid=277986229",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/ac/be/70/be657ed200126c606ded18bd5b78b83a.jpg",
    "shop_name": "Muasam247",
    "occasion": "OCC_1_6",
    "season": "Hạ",
    "price_range": "Dưới 300k",
    "price_vnd": 155000,
    "merchant_tier": 1,
    "target_groups": [
      "Trẻ em"
    ]
  },
  {
    "name": "Đồ chơi máy làm gốm sứ handmade bằng đất sét cao cấp kèm tạp dề và 12 màu tô dễ thương cho bé, quà tặng sinh nhật",
    "desc": "Đồ chơi máy làm gốm sứ handmade bằng đất sét cao cấp kèm tạp dề và 12 màu tô dễ thương cho bé, quà tặng sinh nhật chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/do-choi-may-lam-gom-su-handmade-bang-dat-set-cao-cap-kem-tap-de-va-12-mau-to-de-thuong-cho-be-qua-tang-sinh-nhat-p217613208.html?spid=277620606",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/e5/9e/ee/4734eb7b1966a86985d8499606f44b7a.jpg",
    "shop_name": "HAPPY KIDS Shop đồ chơi cho bé",
    "occasion": "OCC_1_6",
    "season": "Hạ",
    "price_range": "Dưới 300k",
    "price_vnd": 165000,
    "merchant_tier": 2,
    "target_groups": [
      "Trẻ em"
    ]
  },
  {
    "name": "Sách tương tác - Kỹ năng vận động tinh cho bé",
    "desc": "Sách tương tác - Kỹ năng vận động tinh cho bé chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/sach-tuong-tac-ky-nang-van-dong-tinh-cho-be-p262731036.html?spid=262731039",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/f4/26/d6/028b2fbdf1abd294b473177970f77561.png",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_1_6",
    "season": "Hạ",
    "price_range": "Dưới 300k",
    "price_vnd": 122500,
    "merchant_tier": 1,
    "target_groups": [
      "Trẻ em"
    ]
  },
  {
    "name": "Bộ 24 Bút Sáp Màu Hữu Cơ Cho Bé Không Dính Tay, Dễ Lau, Màu Tươi Sáng",
    "desc": "Bộ 24 Bút Sáp Màu Hữu Cơ Cho Bé Không Dính Tay, Dễ Lau, Màu Tươi Sáng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/bo-24-but-sap-mau-huu-co-cho-be-khong-dinh-tay-de-lau-mau-tuoi-sang-p279491195.html?spid=279491196",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/f0/52/47/a96e0049d82926dacbed508e2d04cdc2.jpg",
    "shop_name": "Tiện ích 1708",
    "occasion": "OCC_1_6",
    "season": "Hạ",
    "price_range": "Dưới 300k",
    "price_vnd": 59000,
    "merchant_tier": 1,
    "target_groups": [
      "Trẻ em"
    ]
  },
  {
    "name": "BINBES - B-3558 Balo học sinh Cấp 1 siêu nhẹ, chống gù, chống thấm nước, cặp sách học sinh tiểu học",
    "desc": "BINBES - B-3558 Balo học sinh Cấp 1 siêu nhẹ, chống gù, chống thấm nước, cặp sách học sinh tiểu học chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/binbes-b-3558-balo-hoc-sinh-cap-1-sieu-nhe-chong-gu-chong-tham-nuoc-cap-sach-hoc-sinh-tieu-hoc-p278321063.html?spid=278321069",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/01/36/fe/3f3638bc85307ec1828b434249d2b7c8.jpg",
    "shop_name": "SÁCH NHÂN DÂN - ndbooks",
    "occasion": "OCC_1_6",
    "season": "Hạ",
    "price_range": "Trên 1tr",
    "price_vnd": 1015000,
    "merchant_tier": 1,
    "target_groups": [
      "Trẻ em"
    ]
  },
  {
    "name": "Đồ Chơi Rút Gỗ, SIZE TO, Đồ Chơi Gỗ Với 3 Mẫu Động Vật, Số Và Màu 51Pcs, Đồ Chơi Trẻ Em Thông Minh",
    "desc": "Đồ Chơi Rút Gỗ, SIZE TO, Đồ Chơi Gỗ Với 3 Mẫu Động Vật, Số Và Màu 51Pcs, Đồ Chơi Trẻ Em Thông Minh chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/do-choi-rut-go-size-to-do-choi-go-voi-3-mau-dong-vat-so-va-mau-51pcs-do-choi-tre-em-thong-minh-p278443155.html?spid=278443157",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/66/73/4c/7d737b6b591f110de5c72f9d708b7586.jpg",
    "shop_name": "Muasam247",
    "occasion": "OCC_1_6",
    "season": "Hạ",
    "price_range": "Dưới 300k",
    "price_vnd": 88000,
    "merchant_tier": 1,
    "target_groups": [
      "Trẻ em",
      "Gia đình"
    ]
  },
  {
    "name": "Bảng Vẽ Nam Châm Từ Tính , Bảng Vẽ Xếp Hình Nam Châm Thế Hệ Mới,Đồ Chơi Giáo Dục Xếp Hình Nam Châm, Bảng Vẽ Bút Bi Nam Châm Từ Tính Cho Bé",
    "desc": "Bảng Vẽ Nam Châm Từ Tính , Bảng Vẽ Xếp Hình Nam Châm Thế Hệ Mới,Đồ Chơi Giáo Dục Xếp Hình Nam Châm, Bảng Vẽ Bút Bi Nam Châm Từ Tính Cho Bé chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/bang-ve-nam-cham-tu-tinh-bang-ve-xep-hinh-nam-cham-the-he-moi-p277488421.html?spid=277488423",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/8b/78/20/4c508375d80bde75710623309066d616.jpg",
    "shop_name": "Phụ Kiện Store 76",
    "occasion": "OCC_1_6",
    "season": "Hạ",
    "price_range": "Dưới 300k",
    "price_vnd": 159000,
    "merchant_tier": 1,
    "target_groups": [
      "Trẻ em"
    ]
  },
  {
    "name": "Bảng Viết Cảm Ứng Điện Tử 3D Đa Sắc 16 Inch Thông Minh Tự Xóa Dành Cho Bé - Bảng Vẽ Đồ Họa Bút Dạy Học LCD MÀU TRẮNG - Hàng Chính Hãng BẢNG CON HỌC SINH",
    "desc": "Bảng Viết Cảm Ứng Điện Tử 3D Đa Sắc 16 Inch Thông Minh Tự Xóa Dành Cho Bé - Bảng Vẽ Đồ Họa Bút Dạy Học LCD MÀU TRẮNG - Hàng Chính Hãng BẢNG CON HỌC SINH chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/bang-viet-cam-ung-dien-tu-3d-da-sac-16-inch-thong-minh-tu-xoa-danh-cho-be-bang-ve-do-hoa-but-day-hoc-lcd-mau-trang-hang-chinh-hang-bang-con-hoc-sinh-p279554136.html?spid=279554139",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/66/da/84/599cd5ef138ec14ba98c9c23b7469769.jpg",
    "shop_name": "OM LUCKY WAHIK",
    "occasion": "OCC_1_6",
    "season": "Hạ",
    "price_range": "300k - 1tr",
    "price_vnd": 310000,
    "merchant_tier": 1,
    "target_groups": [
      "Trẻ em"
    ]
  },
  {
    "name": "Tai nghe Bluetooth Apple AirPods 4",
    "desc": "Tai nghe Bluetooth Apple AirPods 4 chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/airpods-4-p276117054.html?spid=276117486",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/52/79/92/011208895c56754f4744381b51234643.jpg",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_BIRTHDAY",
    "season": "Quanh năm",
    "price_range": "Trên 1tr",
    "price_vnd": 2890000,
    "merchant_tier": 1,
    "target_groups": [
      "Bản thân",
      "Bạn thân"
    ]
  },
  {
    "name": "Loa Bluetooth JBL Grip - Hàng Chính Hãng",
    "desc": "Loa Bluetooth JBL Grip - Hàng Chính Hãng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/loa-bluetooth-jbl-grip-hang-chinh-hang-p278968793.html?spid=278968799",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/f5/ca/3a/14218ebf89832d7a0b5fbb6f654c27ff.jpg",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_BIRTHDAY",
    "season": "Quanh năm",
    "price_range": "Trên 1tr",
    "price_vnd": 2390000,
    "merchant_tier": 1,
    "target_groups": [
      "Bạn thân",
      "Bản thân"
    ]
  },
  {
    "name": "Bàn phím cơ gaming có dây EDRA EK316 - Hàng Chính Hãng",
    "desc": "Bàn phím cơ gaming có dây EDRA EK316 - Hàng Chính Hãng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/ban-phim-co-gaming-co-day-edra-ek316-hang-chinh-hang-p278076387.html?spid=278076388",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/f4/83/3f/a6ca65e0d8309d4eead556b23bec7734.jpg",
    "shop_name": "VINSEC",
    "occasion": "OCC_BIRTHDAY",
    "season": "Quanh năm",
    "price_range": "300k - 1tr",
    "price_vnd": 793000,
    "merchant_tier": 1,
    "target_groups": [
      "Bạn thân",
      "Đồng nghiệp"
    ]
  },
  {
    "name": "Chuột Không Dây Logitech PEBBLE 2 M350S | Silent | Bluetooth - Hàng Chính Hãng",
    "desc": "Chuột Không Dây Logitech PEBBLE 2 M350S | Silent | Bluetooth - Hàng Chính Hãng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/chuot-khong-day-logitech-pebble-2-m350s-silent-bluetooth-hang-chinh-hang-p271696859.html?spid=272110391",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/44/8a/0f/6e57406842536ef377529d037b3d896f.png",
    "shop_name": "Trọng Ân audio",
    "occasion": "OCC_BIRTHDAY",
    "season": "Quanh năm",
    "price_range": "300k - 1tr",
    "price_vnd": 559000,
    "merchant_tier": 1,
    "target_groups": [
      "Đồng nghiệp",
      "Bạn thân"
    ]
  },
  {
    "name": "Ví Nam Đứng Nhỏ Gọn, Da Bò SÁP - Vân Tự Nhiên, Size Trung, Thiết Kế Cổ Điển, Đơn Giản - Mỏng Nhẹ, Dáng Đứng - Gập 2, Ngăn Đựng Tiền Có Khóa Kéo, Nhiều Ngăn Để Giấy Tờ Tiện Dụng",
    "desc": "Ví Nam Đứng Nhỏ Gọn, Da Bò SÁP - Vân Tự Nhiên, Size Trung, Thiết Kế Cổ Điển, Đơn Giản - Mỏng Nhẹ, Dáng Đứng - Gập 2, Ngăn Đựng Tiền Có Khóa Kéo, Nhiều Ngăn Để Giấy Tờ Tiện Dụng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/vi-nam-dung-nho-gon-da-bo-sap-van-tu-nhien-size-trung-thiet-ke-co-dien-don-gian-mong-nhe-dang-dung-gap-2-ngan-dung-tien-co-khoa-keo-nhieu-ngan-de-giay-to-tien-dung-p197883132.html?spid=197883134",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/a0/a0/75/610b96f4413ac47fcfb6b879151ea19c.jpg",
    "shop_name": "SAIGIO",
    "occasion": "OCC_BIRTHDAY",
    "season": "Quanh năm",
    "price_range": "300k - 1tr",
    "price_vnd": 900000,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương",
      "Bạn thân"
    ]
  },
  {
    "name": "Thắt lưng nam da bò nguyên chất mặt khóa tự động hợp kim cao cấp",
    "desc": "Thắt lưng nam da bò nguyên chất mặt khóa tự động hợp kim cao cấp chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/that-lung-nam-da-bo-nguyen-chat-mat-khoa-tu-dong-hop-kim-cao-cap-p275631855.html?spid=275631859",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/78/aa/fd/6a4378932d19c154ad1743d965443dbe.PNG",
    "shop_name": "Ananshop688",
    "occasion": "OCC_BIRTHDAY",
    "season": "Quanh năm",
    "price_range": "Dưới 300k",
    "price_vnd": 230000,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương",
      "Sếp / Cấp trên"
    ]
  },
  {
    "name": "Balo Laptop 15.6 Inch Chống Nước, Rộng Rãi Reeyee RY102B - Hàng Chính Hãng",
    "desc": "Balo Laptop 15.6 Inch Chống Nước, Rộng Rãi Reeyee RY102B - Hàng Chính Hãng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/balo-laptop-17-inch-chong-nuoc-rong-rai-reeyee-1018-hang-chinh-hang-p189456989.html?spid=275131380",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/46/c6/84/ff5a3886b2b6ad2034fe8a0f233f2ebc.jpg",
    "shop_name": "Balonation",
    "occasion": "OCC_BIRTHDAY",
    "season": "Quanh năm",
    "price_range": "Trên 1tr",
    "price_vnd": 1155000,
    "merchant_tier": 1,
    "target_groups": [
      "Đồng nghiệp",
      "Bản thân"
    ]
  },
  {
    "name": "Đồng hồ nam chính hãng Lobinni LB11023G-T1,hàng mới,Kính sapphire chống xước,chống nước 50m ,mặt trắng vỏ vàng hồng dây kim loại thép không gỉ 316L ,Đồng hồ cơ (Automatic) ,BH 24 tháng,thiết kế sun and moon sang trọng",
    "desc": "Đồng hồ nam chính hãng Lobinni LB11023G-T1,hàng mới,Kính sapphire chống xước,chống nước 50m ,mặt trắng vỏ vàng hồng dây kim loại thép không gỉ 316L ,Đồng hồ cơ (Automatic) ,BH 24 tháng,thiết kế sun and moon sang trọng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/dong-ho-nam-chinh-hang-lobinni-lb11023g-t1-hang-moi-kinh-sapphire-chong-xuoc-chong-nuoc-50m-mat-trang-vo-vang-hong-day-kim-loai-thep-khong-gi-316l-dong-ho-co-automatic-bh-24-thang-thiet-ke-sun-and-moon-sang-trong-p279274608.html?spid=279274615",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/f9/62/01/73c324e84cfcc43c26d0e6890e94b146.png",
    "shop_name": "Thành Hưng Watch",
    "occasion": "OCC_BIRTHDAY",
    "season": "Quanh năm",
    "price_range": "Trên 1tr",
    "price_vnd": 4510000,
    "merchant_tier": 1,
    "target_groups": [
      "Bản thân",
      "Người thương"
    ]
  },
  {
    "name": "Giày Sneaker Vải Canvas Nam Nữ E12 Kakao Dincox",
    "desc": "Giày Sneaker Vải Canvas Nam Nữ E12 Kakao Dincox chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/giay-sneaker-vai-canvas-nam-nu-e12-kakao-dincox-p275905493.html?spid=275905495",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/d6/d7/11/d20be88c2731ba08c6d6785a54568fec.jpg",
    "shop_name": "Dincox Shoes Official",
    "occasion": "OCC_BIRTHDAY",
    "season": "Quanh năm",
    "price_range": "300k - 1tr",
    "price_vnd": 530000,
    "merchant_tier": 1,
    "target_groups": [
      "Bản thân",
      "Bạn thân"
    ]
  },
  {
    "name": "Nhẫn bạc nam khắc chú đính đá",
    "desc": "Nhẫn bạc nam khắc chú đính đá chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/nhan-bac-nam-khac-chu-dinh-da-p116199930.html?spid=116199940",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/84/0c/71/c40ca1c88d3e2e6fd521d0c325ccba15.jpg",
    "shop_name": "TRANG SỨC PHONG THỦY HADOSA",
    "occasion": "OCC_ANNIVERSARY",
    "season": "Quanh năm",
    "price_range": "Trên 1tr",
    "price_vnd": 2010000,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương"
    ]
  },
  {
    "name": "Đồ Chơi COOLKIDS Máy Chụp Ảnh Lấy Liền Mèo Kitty YT019/PK",
    "desc": "Đồ Chơi COOLKIDS Máy Chụp Ảnh Lấy Liền Mèo Kitty YT019/PK chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/do-choi-cleverhippo-toy-may-chup-anh-lay-lien-meo-kitty-yt019-pk-p211913457.html?spid=274073250",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/42/6e/92/d08e31974979874bd1382d064b8503d2.jpg",
    "shop_name": "Châu Khang",
    "occasion": "OCC_ANNIVERSARY",
    "season": "Quanh năm",
    "price_range": "300k - 1tr",
    "price_vnd": 949000,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương",
      "Bạn thân"
    ]
  },
  {
    "name": "Nước Hoa Nam Versace Pour Homme - Eau De Toilette (100ml)",
    "desc": "Nước Hoa Nam Versace Pour Homme - Eau De Toilette (100ml) chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/nuoc-hoa-nam-versace-pour-homme-eau-de-toilette-100ml-p12107932.html?spid=47422492",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/dc/24/26/28fa34f7b4f9eca22fde1d092da63f69.jpg",
    "shop_name": "Mỹ Phẩm CD",
    "occasion": "OCC_ANNIVERSARY",
    "season": "Quanh năm",
    "price_range": "Trên 1tr",
    "price_vnd": 2399000,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương"
    ]
  },
  {
    "name": "Khung ảnh để bàn kích thước, khung ảnh trang trí Anzzar loại 4cm",
    "desc": "Khung ảnh để bàn kích thước, khung ảnh trang trí Anzzar loại 4cm chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/khung-anh-de-ban-kich-thuoc-khung-anh-trang-tri-anzzar-loai-4cm-p173423773.html?spid=173423775",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/8e/e9/58/7b1e78af387a8db2027f5648505800e2.jpg",
    "shop_name": "ANZZAR HOME",
    "occasion": "OCC_ANNIVERSARY",
    "season": "Quanh năm",
    "price_range": "Dưới 300k",
    "price_vnd": 55000,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương",
      "Gia đình"
    ]
  },
  {
    "name": "Bộ 6 ly thủy tinh pha lê cường lực uống rượu vang 340 ml",
    "desc": "Bộ 6 ly thủy tinh pha lê cường lực uống rượu vang 340 ml chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/bo-6-ly-thuy-tinh-pha-le-cuong-luc-uong-ruou-vang-340-ml-p4951975.html?spid=4951977",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/b6/2e/b3/d8ae0f3acdfd1c476151ef3253c0845d.jpg",
    "shop_name": "Ly Uống Rượu Vang",
    "occasion": "OCC_ANNIVERSARY",
    "season": "Quanh năm",
    "price_range": "300k - 1tr",
    "price_vnd": 590000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình",
      "Đối tác / Khách hàng"
    ]
  },
  {
    "name": "Máy Khuếch Tán Tinh Dầu Cao Cấp Bầu Tiên - Máy Xông Tinh Dầu Siêu Âm 550ml - Tặng Kèm Điều Khiển Từ Xa - Giúp Khuếch Tán Tỏa Hương Thơm Phòng - Hàng Chĩnh Hãng - VinBuy",
    "desc": "Máy Khuếch Tán Tinh Dầu Cao Cấp Bầu Tiên - Máy Xông Tinh Dầu Siêu Âm 550ml - Tặng Kèm Điều Khiển Từ Xa - Giúp Khuếch Tán Tỏa Hương Thơm Phòng - Hàng Chĩnh Hãng - VinBuy chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/may-khuech-tan-tinh-dau-cao-cap-bau-tien-may-xong-tinh-dau-sieu-am-550ml-tang-kem-dieu-khien-tu-xa-giup-khuech-tan-toa-huong-thom-phong-hang-chinh-hang-vinbuy-p72729214.html?spid=72729215",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/47/ae/dc/19a29e25d84b6efd7f6986c6ae1476ff.jpg",
    "shop_name": "VinBuy",
    "occasion": "OCC_ANNIVERSARY",
    "season": "Quanh năm",
    "price_range": "300k - 1tr",
    "price_vnd": 450000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình",
      "Bản thân"
    ]
  },
  {
    "name": "Đồng hồ nam chính hãng Lobinni No.1807-3",
    "desc": "Đồng hồ nam chính hãng Lobinni No.1807-3 chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/dong-ho-nam-chinh-hang-lobinni-no-1807-3-p58124591.html?spid=58124598",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/40/06/b9/debf41ae50cf49a11c82ab692d1d811f.png",
    "shop_name": "Bảo Thanh Watch",
    "occasion": "OCC_ANNIVERSARY",
    "season": "Quanh năm",
    "price_range": "Trên 1tr",
    "price_vnd": 7357143,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương"
    ]
  },
  {
    "name": "Đèn Chiếu LED 3D Xoay 360°,Máy Chiếu Đại Dương Ánh Sáng Động USB, Đèn Ngủ Trang Trí Phòng Ngủ Cho Bé",
    "desc": "Đèn Chiếu LED 3D Xoay 360°,Máy Chiếu Đại Dương Ánh Sáng Động USB, Đèn Ngủ Trang Trí Phòng Ngủ Cho Bé chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/den-chieu-led-3d-xoay-360-may-chieu-dai-duong-anh-sang-dong-usb-den-ngu-trang-tri-phong-ngu-cho-be-p279792242.html?spid=279792243",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/b3/2b/09/730e06fa0b5804d4753f72b17635f58c.jpg",
    "shop_name": "Phố Xinh Store",
    "occasion": "OCC_ANNIVERSARY",
    "season": "Quanh năm",
    "price_range": "Dưới 300k",
    "price_vnd": 115300,
    "merchant_tier": 1,
    "target_groups": [
      "Người thương",
      "Bản thân"
    ]
  },
  {
    "name": "Bộ ấm chén men kem hoa sen xanh gốm sứ Bát Tràng (bộ bình uống trà, bình trà)",
    "desc": "Bộ ấm chén men kem hoa sen xanh gốm sứ Bát Tràng (bộ bình uống trà, bình trà) chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/bo-am-chen-men-kem-hoa-sen-xanh-gom-su-bat-trang-bo-binh-uong-tra-binh-tra-p13679080.html?spid=57669357",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/eb/52/c8/7724bfe560c4a828147e9d85e0736907.jpg",
    "shop_name": "Cửa hàng gốm sứ Bát Tràng",
    "occasion": "OCC_HOUSEWARMING",
    "season": "Quanh năm",
    "price_range": "300k - 1tr",
    "price_vnd": 380000,
    "merchant_tier": 2,
    "target_groups": [
      "Gia đình",
      "Người lớn tuổi"
    ]
  },
  {
    "name": "Robot Bút Bụi, Lau Nhà Thông Minh Xiaomi Dreame D9 Pro - Lực Hút 4000 Pa - Bản Quốc Tế- Hàng Chính Hãng",
    "desc": "Robot Bút Bụi, Lau Nhà Thông Minh Xiaomi Dreame D9 Pro - Lực Hút 4000 Pa - Bản Quốc Tế- Hàng Chính Hãng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/robot-but-bui-lau-nha-thong-minh-xiaomi-dreame-d9-pro-luc-hut-4000-pa-ban-quoc-te-hang-chinh-hang-p216123090.html?spid=275617328",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/48/ae/f6/9c6495eef04ca8a47b587e4bf4c145ff.png",
    "shop_name": "AKIA SmartHome Store",
    "occasion": "OCC_HOUSEWARMING",
    "season": "Quanh năm",
    "price_range": "Trên 1tr",
    "price_vnd": 5999000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình"
    ]
  },
  {
    "name": "Nồi Lẩu Điện 2 Ngăn 8L BEAR DHG-E80H5 (HP-5H80M47) - Hàng Chính Hãng",
    "desc": "Nồi Lẩu Điện 2 Ngăn 8L BEAR DHG-E80H5 (HP-5H80M47) - Hàng Chính Hãng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/noi-lau-dien-2-ngan-8l-bear-dhg-e80h5-hp-5h80m47-hang-chinh-hang-p279306919.html?spid=279306920",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/6a/33/b8/2bc95d355db11e6aea20091ca55659f0.jpg",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_HOUSEWARMING",
    "season": "Quanh năm",
    "price_range": "Trên 1tr",
    "price_vnd": 1174000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình",
      "Bạn thân"
    ]
  },
  {
    "name": "Máy Lọc Không Khí Philips AC0650 (39m2) - Hàng Chính Hãng",
    "desc": "Máy Lọc Không Khí Philips AC0650 (39m2) - Hàng Chính Hãng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/may-loc-khong-khi-philips-ac0650-39m2-hang-chinh-hang-p263079162.html?spid=263079164",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/f7/f0/fd/09d60069df733bbf7387174f3c257236.jpg",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_HOUSEWARMING",
    "season": "Quanh năm",
    "price_range": "Trên 1tr",
    "price_vnd": 1690000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình",
      "Người lớn tuổi"
    ]
  },
  {
    "name": "Bộ Dao Nhà Bếp 3 Món LocknLock CKK308S3 Gallery Knife Set",
    "desc": "Bộ Dao Nhà Bếp 3 Món LocknLock CKK308S3 Gallery Knife Set chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/bo-dao-nha-bep-3-mon-locknlock-ckk308s3-gallery-knife-set-p279214944.html?spid=279214945",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/83/1d/70/03bf0a98abf9ad1143e5992c21b390fc.jpg",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_HOUSEWARMING",
    "season": "Quanh năm",
    "price_range": "Dưới 300k",
    "price_vnd": 280860,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình"
    ]
  },
  {
    "name": "Bình Hoa Ống Cắm Hoa Gốm Sứ Trắng Cao Cấp",
    "desc": "Bình Hoa Ống Cắm Hoa Gốm Sứ Trắng Cao Cấp chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/binh-hoa-ong-cam-hoa-gom-su-trang-cao-cap-p36087300.html?spid=53962127",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/40/c4/52/63920cb8c32c43f3fd4c1a33c9951098.jpg",
    "shop_name": "Gốm sứ Gia Hưng Bát tràng",
    "occasion": "OCC_HOUSEWARMING",
    "season": "Quanh năm",
    "price_range": "Dưới 300k",
    "price_vnd": 195000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình",
      "Đồng nghiệp"
    ]
  },
  {
    "name": "Thảm Lau Chân Phòng Khách Nhà Tắm Nhà Bếp Siêu Thấm Nước - Giao màu ngẫu nhiên",
    "desc": "Thảm Lau Chân Phòng Khách Nhà Tắm Nhà Bếp Siêu Thấm Nước - Giao màu ngẫu nhiên chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/tham-lau-chan-phong-khach-nha-tam-nha-bep-sieu-tham-nuoc-p275351219.html?spid=275351220",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/27/28/34/7b45d69de1f9e4cbe24583a8a018501e.png",
    "shop_name": "Gold",
    "occasion": "OCC_HOUSEWARMING",
    "season": "Quanh năm",
    "price_range": "Dưới 300k",
    "price_vnd": 53900,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình"
    ]
  },
  {
    "name": "Bộ Ga TC Tatana Silver 4 Món Cao Cấp, Chất Vải Mềm Mịn Thoáng Mát - Màu ngẫu nhiên",
    "desc": "Bộ Ga TC Tatana Silver 4 Món Cao Cấp, Chất Vải Mềm Mịn Thoáng Mát - Màu ngẫu nhiên chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/drap-tencel-cao-cap-tatana-silver-p263107340.html?spid=263107342",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/4f/6d/f9/c368df6cd57adcce88e0a46660d22343.jpg",
    "shop_name": "Thế Giới Nệm",
    "occasion": "OCC_HOUSEWARMING",
    "season": "Quanh năm",
    "price_range": "300k - 1tr",
    "price_vnd": 408000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình",
      "Bản thân"
    ]
  },
  {
    "name": "Nồi áp suất điện đa năng Elmich 6L PCE 1809OL - Hàng Chính Hãng",
    "desc": "Nồi áp suất điện đa năng Elmich 6L PCE 1809OL - Hàng Chính Hãng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/noi-ap-suat-dien-da-nang-elmich-6l-pce-1809ol-hang-chinh-hang-p273609531.html?spid=273767907",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/b7/b3/dc/51021dae7e1527d8ce2cf004b98fb049.jpg",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_HOUSEWARMING",
    "season": "Quanh năm",
    "price_range": "Trên 1tr",
    "price_vnd": 1534000,
    "merchant_tier": 1,
    "target_groups": [
      "Gia đình"
    ]
  },
  {
    "name": "Bút Bi Kim Loại Nắp Vặn Cao Cấp Hoa Nâu Mực Xanh - Pentel B811N1",
    "desc": "Bút Bi Kim Loại Nắp Vặn Cao Cấp Hoa Nâu Mực Xanh - Pentel B811N1 chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/but-bi-kim-loai-nap-van-cao-cap-hoa-nau-muc-xanh-pentel-b811n1-p48756131.html?spid=48756132",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/1b/84/56/e9f524c79f8b7a90d3d8f6d27d8b2179.jpg",
    "shop_name": "Nhà sách Fahasa",
    "occasion": "OCC_GRADUATION",
    "season": "Quanh năm",
    "price_range": "300k - 1tr",
    "price_vnd": 483100,
    "merchant_tier": 1,
    "target_groups": [
      "Bạn thân",
      "Đồng nghiệp"
    ]
  },
  {
    "name": "Sổ Tay Ghi Chép A5 Bìa Da Kẻ Ngang Deli - 288 Trang Sổ Tay Bìa Da Chống Nước 80/100gsm Làm Quà Tặng Sang Trọng",
    "desc": "Sổ Tay Ghi Chép A5 Bìa Da Kẻ Ngang Deli - 288 Trang Sổ Tay Bìa Da Chống Nước 80/100gsm Làm Quà Tặng Sang Trọng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/so-tay-ghi-chep-a5-bia-da-ke-ngang-deli-288-trang-so-tay-bia-da-chong-nuoc-80-100gsm-lam-qua-tang-sang-trong-p277621360.html?spid=277621362",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/02/49/7c/793a2b8780b4cb1e7f28857a2405d176.jpg",
    "shop_name": "Deli Official Store",
    "occasion": "OCC_GRADUATION",
    "season": "Quanh năm",
    "price_range": "Dưới 300k",
    "price_vnd": 125000,
    "merchant_tier": 1,
    "target_groups": [
      "Bạn thân",
      "Bản thân"
    ]
  },
  {
    "name": "Sách Đắc Nhân Tâm (Bìa Cứng) (Tái Bản)",
    "desc": "Sách Đắc Nhân Tâm (Bìa Cứng) (Tái Bản) chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/sach-dac-nhan-tam-bia-cung-tai-ban-p555504.html?spid=288002",
    "image": "https://salt.tikicdn.com/cache/280x280/media/catalog/product/product/2e/eb/ad/3e776fea882655620441ec9f6eba9a04.jpg",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_GRADUATION",
    "season": "Quanh năm",
    "price_range": "Dưới 300k",
    "price_vnd": 83160,
    "merchant_tier": 1,
    "target_groups": [
      "Bạn thân",
      "Bản thân"
    ]
  },
  {
    "name": "Tai nghe chụp tai Bluetooth SONY WH-CH720N - Hàng chính hãng",
    "desc": "Tai nghe chụp tai Bluetooth SONY WH-CH720N - Hàng chính hãng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/tai-nghe-chup-tai-bluetooth-sony-wh-ch720n-hang-chinh-hang-p261037681.html?spid=279731826",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/cd/01/32/95ab0ccad6926be622b6e2e415d0de89.png",
    "shop_name": "Tiki Trading",
    "occasion": "OCC_GRADUATION",
    "season": "Quanh năm",
    "price_range": "Trên 1tr",
    "price_vnd": 2990000,
    "merchant_tier": 1,
    "target_groups": [
      "Bản thân",
      "Bạn thân"
    ]
  },
  {
    "name": "Gấu bông tốt nghiệp 25cm TNB214",
    "desc": "Gấu bông tốt nghiệp 25cm TNB214 chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/gau-bong-tot-nghiep-25cm-tnb214-p35252665.html?spid=45014914",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/67/82/f0/fb31f3c52db8c57280f4f387a227edff.png",
    "shop_name": "Đồ Chơi A Sam",
    "occasion": "OCC_GRADUATION",
    "season": "Quanh năm",
    "price_range": "Dưới 300k",
    "price_vnd": 183000,
    "merchant_tier": 1,
    "target_groups": [
      "Bạn thân",
      "Bạn bè"
    ]
  },
  {
    "name": "Chuột không dây wireless USB 2.4Ghz sạc pin Kết Nối Bluetooth, chồng ồn, DIP1600 chuyên dùng cho máy tính, laptop, tivi - Hàng Nhập Khẩu CHUỘT VĂN PHÒNG KHÔNG DÂY",
    "desc": "Chuột không dây wireless USB 2.4Ghz sạc pin Kết Nối Bluetooth, chồng ồn, DIP1600 chuyên dùng cho máy tính, laptop, tivi - Hàng Nhập Khẩu CHUỘT VĂN PHÒNG KHÔNG DÂY chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/chuot-khong-day-wireless-2-4ghz-sac-pin-chong-on-dip1600-chuyen-dung-cho-may-tinh-laptop-tivi-mau-den-hang-nhap-khau-p277499652.html?spid=277499653",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/50/64/d1/2d57bcc2a708cc9db441cfa3921bb962.jpg",
    "shop_name": "OM LUCKY WAHIK",
    "occasion": "OCC_GRADUATION",
    "season": "Quanh năm",
    "price_range": "Dưới 300k",
    "price_vnd": 260000,
    "merchant_tier": 1,
    "target_groups": [
      "Bản thân",
      "Đồng nghiệp"
    ]
  },
  {
    "name": "Dây Đeo Thay Thế Dành Cho Vòng Đeo Tay Thông Minh Xiaomi MiBand 5/ Miband 6 Cartoon - Hàng chính hãng",
    "desc": "Dây Đeo Thay Thế Dành Cho Vòng Đeo Tay Thông Minh Xiaomi MiBand 5/ Miband 6 Cartoon - Hàng chính hãng chất lượng cao chính hãng, thiết kế tinh tế sang trọng, quà tặng ý nghĩa.",
    "link": "https://tiki.vn/day-deo-thay-the-danh-cho-vong-deo-tay-thong-minh-xiaomi-mi-band-5-miband-6-cartoon-hang-chinh-hang-p197878779.html?spid=197878783",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/00/d4/bb/693bd596d821d1531232faaf916f97c8.jpg",
    "shop_name": "Art H Store",
    "occasion": "OCC_GRADUATION",
    "season": "Quanh năm",
    "price_range": "Dưới 300k",
    "price_vnd": 61000,
    "merchant_tier": 1,
    "target_groups": [
      "Bản thân",
      "Bạn thân"
    ]
  },
  {
    "name": "Pin sạc dự phòng Usams CD263 22.5W Fast Charging Power Bank 10000mAh - Hàng Chính Hãng",
    "desc": "Pin sạc dự phòng dung lượng chuẩn 10000mAh hỗ trợ sạc nhanh 22.5W đa cổng tiện dụng, món quà công nghệ thiết thực.",
    "link": "https://tiki.vn/pin-sac-du-phong-usams-cd263-22-5w-fast-charging-power-bank-10000mah-hang-chinh-hang-p279411190.html?spid=279411525",
    "image": "https://salt.tikicdn.com/cache/280x280/ts/product/2d/01/2e/272f3f7263925eb14142d999682269f6.jpg",
    "shop_name": "Nhà Chíp Official",
    "occasion": "OCC_BIRTHDAY",
    "season": "Quanh năm",
    "target_groups": [
      "Gia đình",
      "Bạn thân",
      "Đồng nghiệp",
      "Chung"
    ],
    "price_range": "300k - 1tr",
    "price_vnd": 310000,
    "merchant_tier": 1
  }
] as const;

export const OCCASION_NAMES: Record<string, string> = {
  OCC_TET: "Tết Nguyên Đán",
  OCC_VALENTINE: "Valentine 14/2",
  OCC_8_3: "Quốc tế Phụ nữ 8/3",
  OCC_20_10: "Phụ nữ Việt Nam 20/10",
  OCC_TRUNG_THU: "Tết Trung thu",
  OCC_XMAS: "Giáng sinh",
  OCC_20_11: "Nhà giáo Việt Nam 20/11",
  OCC_BIRTHDAY: "Sinh nhật",
  OCC_ANNIVERSARY: "Kỷ niệm",
  OCC_1_6: "Quốc tế Thiếu nhi 1/6",
  OCC_HOUSEWARMING: "Tân gia",
};

const HINTS: Record<string, string[]> = {
  OCC_TET: ["tết", "trà", "hạt", "mứt"],
  OCC_VALENTINE: ["socola", "hoa", "nước hoa", "trang sức"],
  OCC_8_3: ["mỹ phẩm", "hoa", "khăn lụa", "massage"],
  OCC_20_10: ["dưỡng da", "nến thơm", "túi xách"],
  OCC_TRUNG_THU: ["bánh trung thu", "lồng đèn", "trà"],
  OCC_XMAS: ["giáng sinh", "noel", "áo len", "cốc", "nến thơm"],
  OCC_20_11: ["bút", "sổ tay", "khăn choàng"],
  OCC_BIRTHDAY: ["quà", "sách", "đồng hồ"],
  OCC_ANNIVERSARY: ["album", "trang sức", "hoa"],
  OCC_1_6: ["đồ chơi", "đất nặn", "trẻ em"],
  OCC_HOUSEWARMING: ["tân gia", "ấm chén", "khay gỗ", "nồi cơm"],
};

const SEASON_HINTS: Record<string, string[]> = {
  Xuân: ["hoa", "trà", "tết"],
  Hạ: ["bình nước", "kem chống nắng", "mũ", "quạt"],
  Thu: ["nến", "khăn", "trà", "trung thu"],
  Đông: ["áo len", "khăn", "cốc giữ nhiệt", "giáng sinh"],
};

export const OCCASION_DEFAULT_SEASON: Record<string, string> = {
  OCC_TET: "Xuân",
  OCC_VALENTINE: "Xuân",
  OCC_8_3: "Xuân",
  OCC_TRUNG_THU: "Thu",
  OCC_20_10: "Thu",
  OCC_20_11: "Thu",
  OCC_XMAS: "Đông",
};

export const OCCASION_COMPATIBILITY: Record<string, string[]> = {
  OCC_BIRTHDAY: [
    "hoa", "socola", "nuoc hoa", "duong da", "cham soc da", "trang suc", "nen thom",
    "tai nghe", "sac du phong", "tra", "ca phe", "may massage", "goi ngu", "goi cong thai hoc",
    "binh giu nhiet", "dong ho", "sach", "ao", "vi", "tui xach", "son", "kem duong", "sung massage"
  ],
  OCC_ANNIVERSARY: [
    "hoa", "socola", "nuoc hoa", "duong da", "trang suc", "nen thom", "tai nghe",
    "sac du phong", "tra", "ca phe", "dong ho", "album", "tui xach", "son"
  ],
  OCC_VALENTINE: [
    "hoa", "socola", "nuoc hoa", "duong da", "cham soc da", "trang suc", "nen thom",
    "tai nghe", "sac du phong", "son moi", "son", "tui xach", "banh oreo", "tra"
  ],
  OCC_8_3: [
    "hoa", "socola", "nuoc hoa", "duong da", "cham soc da", "trang suc", "nen thom",
    "tai nghe", "sac du phong", "son", "son moi", "tui xach", "tu mini", "khan lua", "kem duong"
  ],
  OCC_20_10: [
    "hoa", "socola", "nuoc hoa", "duong da", "cham soc da", "trang suc", "nen thom",
    "tai nghe", "sac du phong", "tui xach", "son", "khan", "tra"
  ],
  OCC_TET: [
    "tra", "ca phe", "bo am chen", "gio trai cay", "hat dinh duong", "banh", "mut",
    "binh giu nhiet", "sac du phong", "so ke hoach", "tao do", "son moc hoa"
  ],
  OCC_TRUNG_THU: [
    "banh trung thu", "tra", "bo am chen", "long den", "khuon lam banh"
  ],
  OCC_20_11: [
    "sach", "but", "so tay", "tra", "bo am chen", "binh giu nhiet", "khan choang", "khan"
  ],
  OCC_XMAS: [
    "nen thom", "socola", "khan choang", "khan len", "khan", "tai nghe", "loa bluetooth",
    "sac du phong", "ao len", "coc giu nhiet", "banh nam"
  ],
  OCC_1_6: [
    "dat nan", "do choi", "tre em", "xe", "bup be"
  ],
  OCC_HOUSEWARMING: [
    "khay go", "noi com dien", "binh tra", "nen thom", "khan giay", "bo am chen"
  ],
};

export type PriceRange = "ALL" | "UNDER_300K" | "FROM_300K_TO_1M" | "OVER_1M";

export type QualityCandidate = {
  name: string;
  link: string;
  image: string;
  shop_name: string;
  description?: string;
  priceVnd: number;
  rating: number;
  deliveredSales: number;
  merchantTier: 1 | 2 | 3;
  currency: string;
  occasion?: string;
  season?: string;
  observedAt?: string;
  aff_link?: string;
  priceBand?: Exclude<PriceRange, "ALL">;
  evidence?: string;
  ratingCounts?: { five: number; low: number; total: number };
};

export interface QueryAnalysis {
  normalized: string;
  coreTerms: string[];
  expandedTerms: string[];
  inferredOccasion?: string;
  inferredGroups: CatalogGroup[];
  inferredSeason?: string;
  hasProductIntent: boolean;
  triggerNeed?: string;
}

const NEED_DICTIONARY: Array<{
  triggers: string[];
  needLabel: string;
  core?: string[];
  expanded: string[];
}> = [
  {
    triggers: ["de ngu", "ngu ngon", "kho ngu", "mat ngu", "giac ngu"],
    needLabel: "dễ ngủ",
    expanded: ["tra thao moc", "nen thom", "tinh dau", "goi ngu", "bit mat ngu"],
  },
  {
    triggers: ["dau lung", "moi vai", "moi co", "dau moi", "thoai hoa"],
    needLabel: "giảm đau mỏi",
    expanded: ["may massage", "goi cong thai hoc", "sung massage"],
  },
  {
    triggers: ["ca phe", "coffee"],
    needLabel: "cà phê",
    core: ["ca phe"],
    expanded: ["phin ca phe", "binh giu nhiet", "ly giu nhiet"],
  },
  {
    triggers: ["skincare", "duong da", "cham soc da"],
    needLabel: "skincare",
    expanded: ["serum", "kem duong", "son moi", "mat na", "nuoc hoa"],
  },
  {
    triggers: ["thu gian", "giam stress", "an than", "xa stress"],
    needLabel: "thư giãn",
    expanded: ["nen thom", "tinh dau", "tra thao moc"],
  },
  {
    triggers: ["cong nghe", "do cong nghe"],
    needLabel: "công nghệ",
    expanded: ["tai nghe", "loa bluetooth", "sac du phong", "dong ho"],
  },
];

const KNOWN_CORE_PHRASES = [
  "tai nghe", "ban phim co", "ban phim", "chuot", "loa bluetooth", "loa",
  "sac du phong", "nen thom", "tinh dau", "tra thao moc", "tra", "ca phe",
  "nuoc hoa", "son moi", "son", "ao len", "ao khoac", "ao nam", "ao nu", "ao",
  "khan quang", "khan len", "khan", "vi da", "vi", "tui xach", "dong ho",
  "binh giu nhiet", "coc giu nhiet", "ly giu nhiet", "may massage", "sung massage",
  "goi cong thai hoc", "goi ngu", "bit mat ngu", "banh trung thu", "banh cookie",
  "banh", "socola", "nam linh chi", "me den", "nam", "kem duong", "serum",
  "mat na", "tu mini", "hop qua", "gio qua", "but ky", "but", "so tay", "sach",
  "dat nan", "do choi", "noi com dien", "binh tra", "bo am chen", "may doc sach",
  "tham yoga", "may rua mat",
];

const GROUP_TRIGGER_RULES: Array<{ triggers: string[]; groups: CatalogGroup[] }> = [
  { triggers: ["me", "bo", "ba me", "cha me", "ong ba", "phu huynh"], groups: ["Gia đình", "Người lớn tuổi"] },
  { triggers: ["ban gai", "ban trai", "nguoi yeu", "crush", "vo", "chong"], groups: ["Người thương"] },
  { triggers: ["sep", "truong phong", "giam doc", "quan ly", "cap tren"], groups: ["Sếp / Cấp trên", "Đồng nghiệp"] },
  { triggers: ["thay co", "thay giao", "co giao", "mentor", "giang vien"], groups: ["Thầy cô / Mentor"] },
  { triggers: ["ban than", "ban be", "dong nghiep", "ban hoc"], groups: ["Bạn bè", "Bạn thân", "Đồng nghiệp"] },
  { triggers: ["be", "tre em", "con", "chau"], groups: ["Trẻ em"] },
  { triggers: ["ban than", "cho minh"], groups: ["Bản thân"] },
];

const OCCASION_TRIGGER_RULES: Array<{ triggers: RegExp[]; code: string }> = [
  { triggers: [/sinh nhat/], code: "OCC_BIRTHDAY" },
  { triggers: [/ky niem/, /ngay cuoi/, /yeu nhau/], code: "OCC_ANNIVERSARY" },
  { triggers: [/valentine/, /14\/2/], code: "OCC_VALENTINE" },
  { triggers: [/8\/3/, /quoc te phu nu/], code: "OCC_8_3" },
  { triggers: [/20\/10/, /phu nu viet nam/], code: "OCC_20_10" },
  { triggers: [/20\/11/, /nha giao/], code: "OCC_20_11" },
  { triggers: [/\btet\b/, /tet nguyen dan/], code: "OCC_TET" },
  { triggers: [/trung thu/], code: "OCC_TRUNG_THU" },
  { triggers: [/giang sinh/, /noel/, /christmas/, /xmas/], code: "OCC_XMAS" },
  { triggers: [/quoc te thieu nhi/, /1\/6/], code: "OCC_1_6" },
  { triggers: [/tan gia/, /nha moi/], code: "OCC_HOUSEWARMING" },
];

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  return matrix[b.length][a.length];
}

const fold = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().trim();
const num = (value: unknown) =>
  typeof value === "number" ? value : typeof value === "string" && value.trim() && Number.isFinite(Number(value)) ? Number(value) : NaN;
const finite = (value: number) => (Number.isFinite(value) ? value : null);
const MALL_NAME = /\b(?:mall|official|lazmall|flagship)\b|tiki trading|chinh hang/;

export function sanitizeTitle(rawTitle: string): string {
  let value = rawTitle
    .normalize("NFC")
    .slice(0, 500)
    .replace(/<[^>]*>/g, " ")
    .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, " ");
  value = value
    .replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF]/gu, " ")
    .replace(
      /[\\[(【]\s*(?:chính hãng(?: 100%)?|hàng chính hãng|auth(?:entic)?(?: 100%)?|hot sale(?: mùa (?:xuân|hạ|thu|đông))?|giảm sốc|freeship(?: xtra)?|new arrival|best seller|top 1)\s*[\])】]/giu,
      " "
    )
    .replace(/[\\[(【]\s*(?:nhập mã|mã)\s+[A-Z0-9_-]{2,30}\s+giảm\s+\d{1,3}[Kk%]\s*[\])】]/giu, " ")
    .replace(/(?:^|\s)(?:GIẢM SỐC|FREESHIP(?: XTRA)?|HOT SALE|VOUCHER)(?=\s|$)/giu, " ")
    .replace(/(?:^|\s)#(?:sale|shopee|chinhhang|freeship)(?=\s|$)/giu, " ")
    .replace(/^[\s\[\]()【】|*•–—_-]+|[\s\[\]()【】|*•–—_-]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return Array.from(value).slice(0, 255).join("");
}

export function priceRangeFor(price: number): Exclude<PriceRange, "ALL"> {
  return price < 300_000 ? "UNDER_300K" : price < 1_000_000 ? "FROM_300K_TO_1M" : "OVER_1M";
}

export function isBlacklistedShop(shopName: string): boolean {
  const shop = shopName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  return /(?:tongkho|khobuon|khosi|giare|giasoc|taphoa|thanhly|xahang|chuyensi|hangxachtayfake)/.test(shop);
}

export function qualityGate(item: QualityCandidate, onlyMall = true, priceRange: PriceRange = "ALL"): string | null {
  if (!item.shop_name.trim()) return "UNVERIFIED_MERCHANT";
  if (isBlacklistedShop(item.shop_name)) return "BLACKLIST_SHOP";
  if (item.merchantTier !== 1 && (onlyMall || item.merchantTier !== 2)) return "UNVERIFIED_MERCHANT";
  if (item.currency !== "VND" || !Number.isSafeInteger(item.priceVnd) || item.priceVnd < 0) return "UNKNOWN_PRICE";
  if (
    !Number.isFinite(item.rating) ||
    item.rating < 0 ||
    item.rating > 5 ||
    !Number.isSafeInteger(item.deliveredSales) ||
    item.deliveredSales < 0
  )
    return "UNKNOWN_SOCIAL_PROOF";
  if (
    item.rating < (item.priceVnd >= 1_000_000 ? 4.8 : 4.7) ||
    item.deliveredSales < (item.priceVnd >= 1_000_000 ? 30 : 100)
  )
    return "LOW_SOCIAL_PROOF";
  const counts = item.ratingCounts;
  if (counts && counts.total > 0 && (counts.five / counts.total < 0.85 || counts.low / counts.total > 0.03))
    return "LOW_REVIEW_DISTRIBUTION";
  if (priceRange !== "ALL" && priceRangeFor(item.priceVnd) !== priceRange) return "OUTSIDE_PRICE_RANGE";
  return null;
}

export function normalizeKeyword(value?: string | null): string | undefined {
  if (value == null) return undefined;
  const cleaned = fold(value).replace(/\s+/g, " ").trim();
  return cleaned || undefined;
}

export function normalizeSeason(value?: string | null): string | undefined {
  if (value == null) return undefined;
  const key = fold(value).replace(/^mua\s+/, "");
  if (!key || key === "tat ca" || key === "tat ca mua" || key === "quanh nam") return undefined;
  return ({ xuan: "Xuân", ha: "Hạ", thu: "Thu", dong: "Đông" } as Record<string, string>)[key] ?? value.trim();
}

export function normalizeOccasion(value?: string | null): string | undefined {
  if (value == null) return undefined;
  const raw = value.trim();
  if (/^OCC_[A-Z0-9_]+$/i.test(raw)) return raw.toUpperCase();
  const key = fold(raw);
  if (!key || key === "tat ca" || key === "tat ca dip") return undefined;
  const rules: Array<[RegExp, string]> = [
    [/trung thu/, "OCC_TRUNG_THU"],
    [/8\/3|quoc te phu nu/, "OCC_8_3"],
    [/20\/10|phu nu viet nam/, "OCC_20_10"],
    [/valentine|14\/2/, "OCC_VALENTINE"],
    [/giang sinh|noel|christmas/, "OCC_XMAS"],
    [/\btet\b/, "OCC_TET"],
    [/20\/11|nha giao/, "OCC_20_11"],
    [/sinh nhat/, "OCC_BIRTHDAY"],
    [/ky niem|ngay cuoi|yeu nhau/, "OCC_ANNIVERSARY"],
  ];
  return rules.find(([pattern]) => pattern.test(key))?.[1] ?? raw;
}

export function inferSeasonFromOccasion(occasion?: string | null): string | undefined {
  const normalized = normalizeOccasion(occasion);
  return normalized ? OCCASION_DEFAULT_SEASON[normalized] : undefined;
}

export function analyzeTrendQuery(rawQuery?: string | null): QueryAnalysis {
  const normalized = normalizeKeyword(rawQuery) || "";
  if (!normalized) {
    return {
      normalized: "",
      coreTerms: [],
      expandedTerms: [],
      inferredGroups: [],
      hasProductIntent: false,
    };
  }

  // 1. Inferred Occasion
  let inferredOccasion: string | undefined;
  for (const rule of OCCASION_TRIGGER_RULES) {
    if (rule.triggers.some(re => re.test(normalized))) {
      inferredOccasion = rule.code;
      break;
    }
  }

  // 2. Inferred Groups
  const inferredGroupsSet = new Set<CatalogGroup>();
  for (const rule of GROUP_TRIGGER_RULES) {
    if (rule.triggers.some(trig => new RegExp(`\\b${trig}\\b`, "i").test(normalized))) {
      for (const g of rule.groups) inferredGroupsSet.add(g);
    }
  }

  // 3. Inferred Season from query
  let inferredSeason: string | undefined;
  if (/mua\s+xuan/i.test(normalized)) inferredSeason = "Xuân";
  else if (/mua\s+ha/i.test(normalized)) inferredSeason = "Hạ";
  else if (/mua\s+thu/i.test(normalized)) inferredSeason = "Thu";
  else if (/mua\s+dong/i.test(normalized)) inferredSeason = "Đông";

  // 4. Need Dictionary & Expanded Terms
  const coreTermsSet = new Set<string>();
  const expandedTermsSet = new Set<string>();
  let triggerNeed: string | undefined;

  for (const entry of NEED_DICTIONARY) {
    const matched = entry.triggers.some(trig => normalized.includes(trig));
    if (matched) {
      triggerNeed = triggerNeed || entry.needLabel;
      if (entry.core) {
        for (const c of entry.core) coreTermsSet.add(c);
      }
      for (const e of entry.expanded) expandedTermsSet.add(e);
    }
  }

  // 5. Detect Core Product Phrases directly in normalized text
  for (const phrase of KNOWN_CORE_PHRASES) {
    if (normalized.includes(phrase)) {
      coreTermsSet.add(phrase);
    }
  }

  // If no known phrases matched, and not only stop-words, add clean candidate tokens
  if (coreTermsSet.size === 0 && expandedTermsSet.size === 0) {
    const stripped = normalized
      .replace(/\b(?:qua|tang|qua tang|cho|thich|dep|cao cap|chinh hang|nhat|muon|can|loai|set|combo|dip)\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (stripped.length >= 2) {
      coreTermsSet.add(stripped);
    }
  }

  const coreTerms = [...coreTermsSet];
  const expandedTerms = [...expandedTermsSet];
  const hasProductIntent = coreTerms.length > 0 || expandedTerms.length > 0;

  return {
    normalized,
    coreTerms,
    expandedTerms,
    inferredOccasion,
    inferredGroups: [...inferredGroupsSet],
    inferredSeason,
    hasProductIntent,
    triggerNeed,
  };
}

const BANDS: Record<string, Exclude<PriceRange, "ALL">> = {
  "Dưới 300k": "UNDER_300K",
  "300k - 1tr": "FROM_300K_TO_1M",
  "Trên 1tr": "OVER_1M",
};
const SOURCE_RANK: Record<Source, number> = { LIVE: 0, TREND_SNAPSHOT: 1, EDITORIAL: 2 };

type Source = "LIVE" | "TREND_SNAPSHOT" | "EDITORIAL";
type Candidate = QualityCandidate & { source: Source; groups?: CatalogGroup[] };
export type TrendFilters = { occasion?: string; season?: string; groups: CatalogGroup[]; keyword?: string };

function adapt(raw: any): Candidate | null {
  const name = raw?.name,
    link = raw?.link || raw?.url,
    image = raw?.image;
  if (typeof name !== "string" || typeof link !== "string" || typeof image !== "string") return null;
  const shop = String(raw.shop_name || raw.seller?.name || raw.merchant || raw.domain || "").trim();
  const official =
    raw?.shop_info?.is_official_shop === true ||
    raw?.shop_info?.show_official_shop_label === true ||
    raw?.seller?.is_lazmall === true ||
    raw?.seller?.is_tiki_trading === true ||
    raw?.seller?.is_official_store === true ||
    MALL_NAME.test(fold(`${shop} ${raw.merchant || ""}`));
  const verified = raw?.shop_info?.is_preferred_plus === true || raw?.seller?.is_verified === true;
  const price = num(raw.price_vnd ?? raw.price);
  const rating = num(raw.rating_score ?? raw.rating),
    sales = num(raw.delivered_sales);
  const measured = Number.isFinite(rating) && Number.isFinite(sales);
  return {
    name,
    link,
    image,
    shop_name: shop,
    description: String(raw.short_desc || raw.desc || ""),
    priceVnd: Number.isFinite(price) ? Math.round(price) : NaN,
    currency: String(raw.currency || (Number.isFinite(price) ? "VND" : "")),
    rating,
    deliveredSales: sales,
    merchantTier: official ? 1 : verified || price > 0 ? 2 : 3,
    aff_link: raw.aff_link,
    observedAt: raw.observed_at,
    source: "LIVE",
    evidence: measured ? undefined : "SOCIAL_PROOF_UNVERIFIED",
  };
}

function fromPremium(g: (typeof CURATED_PREMIUM_GIFTS)[number]): Candidate {
  const groups = (g.target_groups as readonly string[]).filter((x): x is CatalogGroup =>
    (CATALOG_GROUPS as readonly string[]).includes(x)
  );
  const priceVnd = g.price_vnd;
  return {
    name: g.name,
    link: g.link,
    image: g.image,
    shop_name: g.shop_name,
    description: `[Chính hãng ${g.shop_name} • Phân khúc ${g.price_range}] ${g.desc}`,
    priceVnd,
    currency: "VND",
    rating: NaN,
    deliveredSales: NaN,
    merchantTier: g.merchant_tier,
    occasion: g.occasion,
    season: g.season,
    groups,
    priceBand: priceRangeFor(priceVnd),
    source: "EDITORIAL",
    evidence: "EDITORIAL_UNVERIFIED",
  };
}

function fromSnapshot(g: (typeof CURATED_TREND_GIFTS)[number]): Candidate {
  const priceVnd = g.price_vnd;
  return {
    name: g.name,
    link: g.link,
    image: g.image,
    shop_name: g.shop_name,
    description: g.desc,
    priceVnd,
    currency: "VND",
    rating: 4.8,
    deliveredSales: 250,
    merchantTier: g.merchant_tier,
    occasion: g.occasion,
    season: g.season,
    source: "TREND_SNAPSHOT",
    evidence: "SOCIAL_PROOF_UNVERIFIED",
    priceBand: priceRangeFor(priceVnd),
  };
}

function unverifiedGate(item: Candidate, onlyMall: boolean, priceRange: PriceRange): string | null {
  if (!item.shop_name.trim()) return "UNVERIFIED_MERCHANT";
  if (isBlacklistedShop(item.shop_name)) return "BLACKLIST_SHOP";
  if (item.merchantTier !== 1 && (onlyMall || item.merchantTier !== 2)) return "UNVERIFIED_MERCHANT";
  const band = item.priceBand ?? (item.priceVnd > 0 ? priceRangeFor(item.priceVnd) : undefined);
  if (priceRange !== "ALL" && band !== priceRange) return "OUTSIDE_PRICE_RANGE";
  return null;
}

function groupsOf(item: Candidate): CatalogGroup[] {
  return (item.groups ??= enrichGift(item.name, item.description).groups);
}

function evaluateOccasionLevel(
  item: Candidate,
  effectiveOccasion?: string,
  hasKeyword = false
): { level: 0 | 1 | 2; isExact: boolean } {
  if (!effectiveOccasion) {
    return { level: 2, isExact: false };
  }
  const itemOccasionNorm = normalizeOccasion(item.occasion);
  const effOccasionNorm = normalizeOccasion(effectiveOccasion);

  if (itemOccasionNorm && effOccasionNorm && itemOccasionNorm === effOccasionNorm) {
    return { level: 2, isExact: true };
  }

  const itemText = fold(`${item.name} ${item.description || ""}`);
  const occasionHints = HINTS[effOccasionNorm || ""] || [];
  const textHasExplicitOccasion = occasionHints.some(h => itemText.includes(fold(h)));

  const isConflictingOccasion =
    itemOccasionNorm &&
    effOccasionNorm &&
    itemOccasionNorm !== effOccasionNorm &&
    ["OCC_TRUNG_THU", "OCC_1_6"].includes(itemOccasionNorm);

  if (isConflictingOccasion) {
    return { level: 0, isExact: false };
  }

  if (textHasExplicitOccasion && (!itemOccasionNorm || itemOccasionNorm === effOccasionNorm)) {
    return { level: 2, isExact: true };
  }

  // When keyword is present, allow versatile match
  if (hasKeyword) {
    const compatibleCategories = OCCASION_COMPATIBILITY[effOccasionNorm || ""];
    if (compatibleCategories) {
      const isCompatible = compatibleCategories.some(cat => itemText.includes(cat));
      if (isCompatible) {
        return { level: 1, isExact: false };
      }
    }
  }

  return { level: 0, isExact: false };
}

function evaluateKeywordMatch(
  item: Candidate,
  analysis: QueryAnalysis
): { level: 0 | 1 | 2 | 3; matchedTerm?: string; isExpanded: boolean } {
  if (!analysis.hasProductIntent && analysis.coreTerms.length === 0 && analysis.expandedTerms.length === 0) {
    return { level: 0, isExpanded: false };
  }
  const nameFolded = fold(item.name);
  const descFolded = fold(item.description || "");

  // Match core terms
  for (const term of analysis.coreTerms) {
    if (nameFolded.includes(term)) {
      return { level: 3, matchedTerm: term, isExpanded: false };
    }
  }

  // Soft typo check on title tokens for single-token terms of length >= 4
  const titleTokens = nameFolded.split(/\s+/).filter(Boolean);
  for (const term of analysis.coreTerms) {
    const termTokens = term.split(/\s+/).filter(Boolean);
    if (termTokens.length === 1 && term.length >= 4) {
      if (titleTokens.some(tok => levenshteinDistance(tok, term) <= 1)) {
        return { level: 3, matchedTerm: term, isExpanded: false };
      }
    }
  }

  // Core terms in description
  for (const term of analysis.coreTerms) {
    if (descFolded.includes(term)) {
      return { level: 2, matchedTerm: term, isExpanded: false };
    }
  }

  // Expanded terms
  for (const term of analysis.expandedTerms) {
    if (nameFolded.includes(term) || descFolded.includes(term)) {
      return { level: 1, matchedTerm: term, isExpanded: true };
    }
  }

  // Full normalized query match if present
  if (analysis.normalized) {
    if (nameFolded.includes(analysis.normalized)) {
      return { level: 3, matchedTerm: analysis.normalized, isExpanded: false };
    }
    if (descFolded.includes(analysis.normalized)) {
      return { level: 2, matchedTerm: analysis.normalized, isExpanded: false };
    }
  }

  return { level: 0, isExpanded: false };
}

function generateMatchReason(
  item: Candidate,
  matchedTerm: string | undefined,
  keywordLevel: number,
  isExactOccasion: boolean,
  effectiveOccasion: string | undefined,
  effectiveGroups: CatalogGroup[],
  isExpanded: boolean,
  triggerNeed?: string
): string {
  const parts: string[] = [];

  if (matchedTerm) {
    if (isExpanded && triggerNeed) {
      parts.push(`Gợi ý từ nhu cầu "${triggerNeed}": khớp "${matchedTerm}"`);
    } else {
      parts.push(`Khớp "${matchedTerm}" trong ${keywordLevel >= 2 ? "tên" : "mô tả"}`);
    }
  }

  if (effectiveOccasion) {
    const occLabel = OCCASION_NAMES[effectiveOccasion] || effectiveOccasion;
    if (isExactOccasion) {
      parts.push(`quà đúng dịp ${occLabel}`);
    } else {
      parts.push(`quà đa năng phù hợp ${occLabel}`);
    }
  }

  const itemGroups = groupsOf(item);
  const matchedGroups = effectiveGroups.filter(g => itemGroups.includes(g));
  if (matchedGroups.length > 0) {
    parts.push(`phù hợp ${matchedGroups.slice(0, 2).join(", ")}`);
  }

  if (parts.length === 0) {
    return "Phù hợp bộ lọc giá và nhóm đang chọn.";
  }

  let reason = parts.join("; ") + ".";
  if (reason.length > 240) {
    reason = reason.slice(0, 237) + "...";
  }
  return reason;
}

function score(
  item: Candidate,
  filters: TrendFilters,
  seasonExact: boolean,
  keywordLevel: number,
  occasionLevel: number,
  analysis: QueryAnalysis
): number {
  const occasionScore = occasionLevel === 2 ? 60 : occasionLevel === 1 ? 30 : 0;
  const keywordScore = keywordLevel === 3 ? 30 : keywordLevel === 2 ? 20 : keywordLevel === 1 ? 10 : 0;
  const groups = groupsOf(item);
  const effectiveGroups = filters.groups.length > 0 ? filters.groups : analysis.inferredGroups;
  const overlap = effectiveGroups.length ? groups.filter(g => effectiveGroups.includes(g)).length : 0;
  const groupScore = effectiveGroups.length ? Math.round(4 * (overlap / effectiveGroups.length)) : 0;
  const seasonScore = seasonExact ? 2 : 0;
  const ratingScore = Number.isFinite(item.rating) ? Math.min(Math.max((item.rating - 4.7) / 0.3, 0), 1) : 0;
  const salesScore = Number.isFinite(item.deliveredSales)
    ? Math.min(Math.max(Math.log1p(item.deliveredSales) / Math.log1p(1000), 0), 1)
    : 0;
  const age = item.observedAt ? Math.max(0, (Date.now() - new Date(item.observedAt).getTime()) / 86400000) : 0;
  const freshnessScore = 2 * Math.min(Math.max(1 - age / 30, 0), 1);

  const rawSum = occasionScore + keywordScore + groupScore + seasonScore + ratingScore + salesScore + freshnessScore;
  return Math.min(Math.round(rawSum), 100);
}

function matchFilters(
  item: Candidate,
  filters: TrendFilters,
  analysis: QueryAnalysis
): {
  seasonExact: boolean;
  keywordLevel: 0 | 1 | 2 | 3;
  occasionLevel: 0 | 1 | 2;
  isExactOccasion: boolean;
  matchedTerm?: string;
  isExpanded: boolean;
} | null {
  const text = `${item.name} ${item.description || ""}`.toLocaleLowerCase("vi");
  const hit = (words?: string[]) => (words || []).some(word => text.includes(word));

  const hasKeyword = Boolean(filters.keyword && analysis.hasProductIntent);
  const kwMatch = evaluateKeywordMatch(item, analysis);
  if (hasKeyword && kwMatch.level === 0) return null;

  const occMatch = evaluateOccasionLevel(item, filters.occasion, hasKeyword);
  if (filters.occasion && occMatch.level === 0) return null;

  if (filters.groups.length && !groupsOf(item).some(group => filters.groups.includes(group))) return null;

  let seasonExact = false;
  if (filters.season) {
    if (item.season) {
      seasonExact = item.season === filters.season;
      if (!seasonExact && item.season !== "Quanh năm") return null;
    } else {
      seasonExact = hit(SEASON_HINTS[filters.season]);
    }
  }

  return {
    seasonExact,
    keywordLevel: kwMatch.level,
    occasionLevel: occMatch.level,
    isExactOccasion: occMatch.isExact,
    matchedTerm: kwMatch.matchedTerm,
    isExpanded: kwMatch.isExpanded,
  };
}

function computeFilterSuggestions(
  pool: Candidate[],
  filters: TrendFilters,
  onlyMall: boolean,
  priceRange: PriceRange,
  count: number,
  currentEligibleCount: number,
  analysis: QueryAnalysis
): Array<{
  type: "RELAX_PRICE" | "INCLUDE_NON_MALL" | "CLEAR_OCCASION";
  label: string;
  countGain: number;
}> {
  if (currentEligibleCount >= count) return [];

  const suggestions: Array<{
    type: "RELAX_PRICE" | "INCLUDE_NON_MALL" | "CLEAR_OCCASION";
    label: string;
    countGain: number;
  }> = [];

  const baseCount = Math.min(count, currentEligibleCount);

  if (priceRange !== "ALL") {
    let eligible = 0;
    for (const item of pool) {
      const reason = item.evidence ? unverifiedGate(item, onlyMall, "ALL") : qualityGate(item, onlyMall, "ALL");
      if (reason) continue;
      const match = matchFilters(item, filters, analysis);
      if (match) eligible++;
    }
    const gain = Math.min(count, eligible) - baseCount;
    if (gain > 0) {
      suggestions.push({
        type: "RELAX_PRICE",
        label: `Mở rộng tất cả mức giá (có thể thêm ${gain} món trong nguồn hiện tại)`,
        countGain: gain,
      });
    }
  }

  if (onlyMall) {
    let eligible = 0;
    for (const item of pool) {
      const reason = item.evidence ? unverifiedGate(item, false, priceRange) : qualityGate(item, false, priceRange);
      if (reason) continue;
      const match = matchFilters(item, filters, analysis);
      if (match) eligible++;
    }
    const gain = Math.min(count, eligible) - baseCount;
    if (gain > 0) {
      suggestions.push({
        type: "INCLUDE_NON_MALL",
        label: `Bao gồm cả gian hàng uy tín ngoài Mall (có thể thêm ${gain} món trong nguồn hiện tại)`,
        countGain: gain,
      });
    }
  }

  if (filters.occasion) {
    const relaxedFilters: TrendFilters = {
      ...filters,
      occasion: undefined,
      season: normalizeSeason(filters.season),
    };
    let eligible = 0;
    for (const item of pool) {
      const reason = item.evidence ? unverifiedGate(item, onlyMall, priceRange) : qualityGate(item, onlyMall, priceRange);
      if (reason) continue;
      const match = matchFilters(item, relaxedFilters, { ...analysis, inferredOccasion: undefined });
      if (match) eligible++;
    }
    const gain = Math.min(count, eligible) - baseCount;
    if (gain > 0) {
      suggestions.push({
        type: "CLEAR_OCCASION",
        label: `Bỏ giới hạn dịp lễ (có thể thêm ${gain} món trong nguồn hiện tại)`,
        countGain: gain,
      });
    }
  }

  const PRECEDENCE: Record<string, number> = { RELAX_PRICE: 1, INCLUDE_NON_MALL: 2, CLEAR_OCCASION: 3 };
  suggestions.sort((a, b) => b.countGain - a.countGain || PRECEDENCE[a.type] - PRECEDENCE[b.type]);
  return suggestions;
}

const liveEndpoints = [
  "top_products",
  "datafeeds?domain=shopee.vn&limit=20&page=1",
  "datafeeds?domain=lazada.vn&limit=20&page=1",
  "datafeeds?domain=tiki.vn&limit=20&page=1",
];

function list(data: any): any[] {
  return Array.isArray(data?.data) ? data.data : Array.isArray(data?.data?.data) ? data.data.data : [];
}

type Existing = { kind: "DRAFT"; draft: any } | { kind: "CLOSED" } | null;

export type TrendDeps = {
  fetchLive: (params?: { keyword?: string; page?: number }) => Promise<{ items: any[]; failures: number }>;
  find: (url: string) => Promise<Existing>;
  mirror: (url: string) => Promise<string>;
  affiliate: (url: string) => Promise<string>;
  create: (input: DraftInput) => Promise<any>;
  discard: (imageUrl: string) => Promise<void>;
};

const defaultDeps: TrendDeps = {
  async fetchLive(params?: { keyword?: string; page?: number }) {
    let key: string | null = null;
    try {
      key = await getAccessKey();
    } catch {
      /* no authenticated source */
    }
    if (!key) return { items: [], failures: 0 };
    const page = Number.isInteger(params?.page) && params!.page! >= 1 && params!.page! <= 5 ? params!.page! : 1;
    const kw = params?.keyword?.trim();
    const kwParam = kw ? `&keyword=${encodeURIComponent(kw)}` : "";
    const endpoints = [
      "top_products",
      `datafeeds?domain=shopee.vn&limit=20&page=${page}${kwParam}`,
      `datafeeds?domain=lazada.vn&limit=20&page=${page}${kwParam}`,
      `datafeeds?domain=tiki.vn&limit=20&page=${page}${kwParam}`,
    ];
    const results = await Promise.allSettled(endpoints.map(endpoint => accessTrade(endpoint, key!)));
    return {
      items: results.flatMap(result => (result.status === "fulfilled" ? list(result.value) : [])),
      failures: results.filter(result => result.status === "rejected").length,
    };
  },
  async find(url) {
    const pool = createCatalogPool();
    try {
      await pool.connect();
      const draft = await pool
        .request()
        .input("url", sql.NVarChar(2048), url)
        .query(
          "SELECT TOP 1 draft_id, status FROM dbo.CatalogGiftDrafts WHERE original_url=@url ORDER BY CASE WHEN status='DRAFT' THEN 0 ELSE 1 END"
        );
      const row = draft.recordset[0];
      if (row) return row.status === "DRAFT" ? { kind: "DRAFT", draft: await getDraft(row.draft_id) } : { kind: "CLOSED" };
      const gift = await pool
        .request()
        .input("url", sql.NVarChar(2048), url)
        .query("SELECT TOP 1 1 AS found FROM dbo.CatalogGifts WHERE original_url=@url");
      return gift.recordset.length ? { kind: "CLOSED" } : null;
    } finally {
      await pool.close();
    }
  },
  mirror: mirrorCatalogImage,
  async affiliate(url) {
    try {
      return (await convertOne(url)).value.affiliateUrl;
    } catch {
      return url;
    }
  },
  create: createDraft,
  discard: imageUrl => deleteUploadedObject(catalogStorageKey(imageUrl.split("/").at(-1)!)),
};

export async function scanTrends(input: any, deps: TrendDeps = defaultDeps) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Bộ lọc không hợp lệ.");
  const count = input.count ?? 10;
  const onlyMall = input.onlyMall ?? input.onlyOfficial ?? true;
  const aliases: Record<string, PriceRange> = {
    "300K_TO_1M": "FROM_300K_TO_1M",
    "300K_1M": "FROM_300K_TO_1M",
    ABOVE_1M: "OVER_1M",
  };
  const priceRange: PriceRange = aliases[input.priceRange] || input.priceRange || "ALL";
  const explicitGroups = [...(Array.isArray(input.groups) ? input.groups : []), ...(input.group ? [input.group] : [])];

  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > 20 ||
    typeof onlyMall !== "boolean" ||
    (input.onlyMall !== undefined && input.onlyOfficial !== undefined && input.onlyMall !== input.onlyOfficial) ||
    !["ALL", "UNDER_300K", "FROM_300K_TO_1M", "OVER_1M"].includes(priceRange) ||
    (input.groups != null && !Array.isArray(input.groups)) ||
    explicitGroups.length > CATALOG_GROUPS.length * 2 ||
    explicitGroups.some(group => !CATALOG_GROUPS.includes(group)) ||
    [input.occasion, input.season].some(value => value != null && (typeof value !== "string" || value.length > 128)) ||
    (input.keyword != null && (typeof input.keyword !== "string" || input.keyword.length > 120))
  ) {
    throw new Error("Bộ lọc không hợp lệ.");
  }

  const analysis = analyzeTrendQuery(input.keyword);
  const explicitOccasion = normalizeOccasion(input.occasion);
  const effectiveOccasion = explicitOccasion ?? analysis.inferredOccasion;
  const effectiveSeason =
    inferSeasonFromOccasion(effectiveOccasion) ?? normalizeSeason(input.season) ?? analysis.inferredSeason;

  const filters: TrendFilters = {
    occasion: effectiveOccasion,
    season: effectiveSeason,
    groups: [...new Set<CatalogGroup>(explicitGroups)],
    keyword: analysis.normalized || undefined,
  };

  const isPreview = input.mode === "preview" || input.previewOnly === true;
  const isCommit = input.mode === "commit";
  const selectedUrls: string[] | null = Array.isArray(input.selectedUrls) ? input.selectedUrls : null;

  const rejectedCounts: Record<string, number> = {};
  const rejected = (reason: string) => {
    rejectedCounts[reason] = (rejectedCounts[reason] || 0) + 1;
  };

  const safePage = Number.isInteger(input.page) && input.page >= 1 && input.page <= 5 ? input.page : 1;
  const live = await deps.fetchLive({
    keyword: analysis.coreTerms[0] || analysis.normalized || undefined,
    page: safePage,
  });
  if (live.failures) rejectedCounts.SOURCE_UNAVAILABLE = live.failures;
  const pool: Candidate[] = [...CURATED_PREMIUM_GIFTS.map(fromPremium), ...CURATED_TREND_GIFTS.map(fromSnapshot)];
  for (const raw of live.items) {
    const candidate = adapt(raw);
    if (candidate) pool.push(candidate);
    else rejected("INVALID_SOURCE");
  }

  const ranked: Array<{
    item: Candidate;
    seasonExact: boolean;
    score: number;
    match: NonNullable<ReturnType<typeof matchFilters>>;
  }> = [];

  for (const item of pool) {
    const reason = item.evidence ? unverifiedGate(item, onlyMall, priceRange) : qualityGate(item, onlyMall, priceRange);
    if (reason) {
      rejected(reason);
      continue;
    }
    const match = matchFilters(item, filters, analysis);
    if (!match) {
      rejected("FILTERED_OUT");
      continue;
    }
    const itemScore = score(item, filters, match.seasonExact, match.keywordLevel, match.occasionLevel, analysis);
    ranked.push({
      item,
      seasonExact: match.seasonExact,
      score: itemScore,
      match,
    });
  }

  ranked.sort((a, b) => {
    if (filters.keyword) {
      return (
        b.score - a.score ||
        Number(b.seasonExact) - Number(a.seasonExact) ||
        SOURCE_RANK[a.item.source] - SOURCE_RANK[b.item.source] ||
        a.item.link.localeCompare(b.item.link)
      );
    }
    return (
      Number(b.seasonExact) - Number(a.seasonExact) ||
      b.score - a.score ||
      SOURCE_RANK[a.item.source] - SOURCE_RANK[b.item.source] ||
      a.item.link.localeCompare(b.item.link)
    );
  });

  const filterSuggestions = computeFilterSuggestions(
    pool,
    filters,
    onlyMall,
    priceRange,
    count,
    ranked.length,
    analysis
  );

  // 1. Preview Mode: Return candidate gifts without DB writes or S3 uploads
  if (isPreview) {
    const previewCandidates = ranked.slice(0, count);
    const items = previewCandidates.map(({ item, score: qualityScore, match }) => {
      const originalUrl = checkedUrl(item.link).href;
      const title = sanitizeTitle(item.name) || Array.from(item.name).slice(0, 255).join("");
      const enriched = enrichGift(
        title,
        item.description || "",
        effectiveOccasion,
        filters.season,
        filters.groups.length === 1 ? filters.groups[0] : undefined
      );
      const overlap = (item.groups ?? enriched.groups).filter(group => filters.groups.includes(group));
      const draftGroups = [...new Set([...overlap, ...(item.groups ?? enriched.groups)])].slice(0, 4);

      const effectiveGroups = filters.groups.length > 0 ? filters.groups : analysis.inferredGroups;
      const matchReason = generateMatchReason(
        item,
        match.matchedTerm,
        match.keywordLevel,
        match.isExactOccasion,
        effectiveOccasion,
        effectiveGroups,
        match.isExpanded,
        analysis.triggerNeed
      );

      return {
        originalUrl,
        imageUrl: item.image || GIFT_PLACEHOLDER_IMAGE,
        title,
        description: enriched.description,
        matchReason,
        affiliateUrl: item.aff_link ? checkedUrl(item.aff_link).href : originalUrl,
        platform: platformFor(originalUrl),
        provider: item.shop_name.slice(0, 255) || null,
        tags: enriched.tags,
        groups: draftGroups,
        occasionTag: effectiveOccasion || input.occasion || null,
        seasonTag: filters.season || null,
        sourceType: "AI_TREND" as const,
        rawTitle: item.name,
        titleReviewRequired: title.length < 10,
        merchantTier: item.merchantTier,
        ratingScore: finite(item.rating),
        salesCount: finite(item.deliveredSales),
        priceVnd: finite(item.priceVnd),
        priceRange: item.priceBand ?? (item.priceVnd > 0 ? priceRangeFor(item.priceVnd) : null),
        qualityScore,
        qualityReasons: item.evidence ? [item.evidence] : [],
        source: item.source,
        refreshed: false,
      };
    });

    return {
      items,
      createdCount: 0,
      refreshedCount: 0,
      failedCount: 0,
      rejectedCounts,
      filterSuggestions,
    };
  }

  // 2. Commit Mode or Legacy Mode
  const mirrorImage = async (url: string) => {
    if (url && !/^https:\/\/cdn\.memoha\.vn\//i.test(url)) {
      try {
        return await deps.mirror(url);
      } catch {}
    }
    try {
      return await deps.mirror(GIFT_PLACEHOLDER_IMAGE);
    } catch {
      return url || GIFT_PLACEHOLDER_IMAGE;
    }
  };

  const targetCandidates = selectedUrls
    ? ranked.filter(({ item }) => {
        try {
          const checked = checkedUrl(item.link).href;
          return selectedUrls.includes(checked) || selectedUrls.includes(item.link);
        } catch {
          return false;
        }
      })
    : ranked;

  const items: any[] = [];
  const existing: Array<{ item: Candidate; draft: any; matchReason: string }> = [];
  const errors: Array<{ originalUrl: string; code: string; message: string }> = [];
  const seen = new Set<string>();
  let failedCount = 0;

  for (const { item, score: qualityScore, match } of targetCandidates) {
    if (!selectedUrls && items.length >= count) break;
    let originalUrl: string;
    try {
      originalUrl = checkedUrl(item.link).href;
    } catch {
      rejected("INVALID_URL");
      continue;
    }
    if (seen.has(originalUrl)) continue;
    seen.add(originalUrl);

    const effectiveGroups = filters.groups.length > 0 ? filters.groups : analysis.inferredGroups;
    const matchReason = generateMatchReason(
      item,
      match.matchedTerm,
      match.keywordLevel,
      match.isExactOccasion,
      effectiveOccasion,
      effectiveGroups,
      match.isExpanded,
      analysis.triggerNeed
    );

    try {
      const found = await deps.find(originalUrl);
      if (found?.kind === "DRAFT") {
        existing.push({ item, draft: found.draft, matchReason });
        continue;
      }
      if (found) {
        rejected("DUPLICATE");
        if (selectedUrls) {
          errors.push({
            originalUrl,
            code: "DUPLICATE",
            message: "Sản phẩm đã tồn tại trong catalog hoặc đã xử lý.",
          });
        }
        continue;
      }

      const title = sanitizeTitle(item.name) || Array.from(item.name).slice(0, 255).join("");
      const enriched = enrichGift(
        title,
        item.description || "",
        effectiveOccasion,
        filters.season,
        filters.groups.length === 1 ? filters.groups[0] : undefined
      );
      const overlap = (item.groups ?? enriched.groups).filter(group => filters.groups.includes(group));
      const draftGroups = [...new Set([...overlap, ...(item.groups ?? enriched.groups)])]
        .filter(g => (CATALOG_GROUPS as readonly string[]).includes(g))
        .slice(0, 4);
      if (draftGroups.length === 0) draftGroups.push("Chung");
      const imageUrl = await mirrorImage(item.image);

      try {
        let affiliateUrl = originalUrl;
        if (item.aff_link) {
          try { affiliateUrl = checkedUrl(item.aff_link).href; } catch {}
        }
        if (affiliateUrl === originalUrl) {
          try { affiliateUrl = await deps.affiliate(originalUrl); } catch {}
        }

        const draft = await deps.create({
          title,
          description: enriched.description,
          imageUrl,
          platform: platformFor(originalUrl),
          provider: item.shop_name.slice(0, 255) || null,
          affiliateUrl,
          originalUrl,
          tags: enriched.tags,
          groups: draftGroups,
          occasionTag: effectiveOccasion || input.occasion || null,
          seasonTag: filters.season || null,
          sourceType: "AI_TREND",
        });

        items.push({
          ...draft,
          rawTitle: item.name,
          titleReviewRequired: title.length < 10,
          merchantTier: item.merchantTier,
          ratingScore: finite(item.rating),
          salesCount: finite(item.deliveredSales),
          priceVnd: finite(item.priceVnd),
          priceRange: item.priceBand ?? (item.priceVnd > 0 ? priceRangeFor(item.priceVnd) : null),
          qualityScore,
          qualityReasons: item.evidence ? [item.evidence] : [],
          source: item.source,
          refreshed: false,
          matchReason,
        });
      } catch (error) {
        await deps.discard(imageUrl);
        throw error;
      }
    } catch (err) {
      console.error("[TrendEngine Persist Error]", originalUrl, err);
      failedCount++;
      if (selectedUrls) {
        errors.push({
          originalUrl,
          code: "PERSIST_FAILED",
          message: (err as any)?.message || (typeof err === "string" ? err : "Lỗi lưu sản phẩm vào hàng đợi."),
        });
      }
    }
  }

  const createdCount = items.length;
  const maxRefreshed = selectedUrls ? existing.length : count - createdCount;
  for (const { item, draft, matchReason } of existing.slice(0, maxRefreshed)) {
    items.push({
      ...draft,
      rawTitle: item.name,
      merchantTier: item.merchantTier,
      priceVnd: finite(item.priceVnd),
      priceRange: item.priceBand ?? (item.priceVnd > 0 ? priceRangeFor(item.priceVnd) : null),
      qualityReasons: item.evidence ? [item.evidence] : [],
      source: item.source,
      refreshed: true,
      matchReason,
    });
  }

  if (selectedUrls) {
    for (const url of selectedUrls) {
      if (!seen.has(url) && !errors.some(e => e.originalUrl === url)) {
        errors.push({
          originalUrl: url,
          code: "CANDIDATE_UNAVAILABLE",
          message: "Sản phẩm không có trong danh sách ứng viên hợp lệ.",
        });
      }
    }
  }

  const response: any = {
    items,
    createdCount,
    refreshedCount: items.length - createdCount,
    failedCount,
    rejectedCounts,
  };

  if (!selectedUrls && filterSuggestions.length > 0) {
    response.filterSuggestions = filterSuggestions;
  }
  if (selectedUrls && errors.length > 0) {
    response.errors = errors;
  }

  return response;
}

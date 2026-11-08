// Canonical 21 Tour Steps according to TOUR-01 BA & UIUX Specifications (7 screens)
export interface TourStep {
  step: number;
  code: string;
  route: string;
  anchor: string;
  title: string;
  description: string;
  placement?: 'top' | 'bottom' | 'left' | 'right' | 'center';
}

export const TOUR_STEPS: TourStep[] = [
  {
    "step": 1,
    "code": "STEP_01_DASHBOARD_WELCOME",
    "route": "/home",
    "anchor": "home-overview",
    "title": "🌿 Chào mừng bạn đến với khu vườn Memoha!",
    "description": "*\"Đây là **Dashboard (Bảng điều khiển trung tâm)** — nơi mỗi ngày chào đón bạn bằng cái nhìn ấm áp và rõ ràng nhất về những người bạn trân quý. Chỉ cần vài phút dạo qua 6 khu vực nhỏ này, bạn sẽ nắm trọn cách Memoha giúp bạn ghi nhớ mọi điều thân thương.\"*"
  },
  {
    "step": 2,
    "code": "STEP_02_DASHBOARD_UPCOMING",
    "route": "/home",
    "anchor": "home-upcoming-calendar",
    "title": "📅 Theo dõi những ngày đặc biệt sắp tới",
    "description": "*\"Mọi ngày sinh nhật, kỷ niệm hay ngày giỗ Âm – Dương lịch trong 30 ngày tới sẽ tự động hiện lên tại đây kèm số ngày đếm ngược và trạng thái chuẩn bị quà. Bên cạnh là **Lịch tháng** và **Góc kết nối** nhắc bạn hỏi thăm những người thân đã lâu chưa trò chuyện.\"*"
  },
  {
    "step": 3,
    "code": "STEP_03_REL_NAV_AND_ADD",
    "route": "/relationships",
    "anchor": "rel-add-btn",
    "title": "💛 Tab Mối quan hệ & Thêm mối quan hệ mới",
    "description": "*\"Tab **Mối quan hệ** là trái tim của Memoha. Hãy bấm nút **`+ Thêm mối quan hệ`** để mở khung **`\"Thêm mối quan hệ mới\"`** mỗi khi bạn muốn lưu một người quan trọng vào khu vườn của mình — từ bố mẹ, người thương cho đến bạn thân, đồng nghiệp. Ngay trong khung tạo mới này, bạn có thể nhập luôn **Ngày sinh nhật Âm/Dương**, **Sở thích & Điều kiêng kỵ** (các trường tùy chọn), hoặc tạo nhanh tên gọi trước rồi bổ sung sau qua nút **`\"Chỉnh sửa\"`** và khung chi tiết bên phải.\"*"
  },
  {
    "step": 4,
    "code": "STEP_04_REL_GROUPS",
    "route": "/relationships",
    "anchor": "rel-groups-manage",
    "title": "🗂️ Quản lý Nhóm quan hệ linh hoạt",
    "description": "*\"Memoha tạo sẵn cho bạn 4 nhóm quen thuộc: **Gia đình, Người thương, Bạn thân, Bạn bè**. Bạn có thể bấm vào các thẻ lọc để tìm nhanh, hoặc mở nút **`Nhóm quan hệ`** để tự tạo thêm, đổi tên hay sắp xếp các nhóm mới theo ý muốn (như 'Đồng nghiệp', 'Khách hàng thân thiết').\"*"
  },
  {
    "step": 5,
    "code": "STEP_05_REL_BIRTHDAY_NOTES",
    "route": "/relationships",
    "anchor": "rel-birthday-notes",
    "title": "🎂 Lưu Ngày sinh nhật Âm/Dương lịch & Ghi chú riêng tư",
    "description": "*\"Bạn có thể điền **Ngày sinh nhật theo cả Dương lịch hoặc Âm lịch Việt Nam** (hỗ trợ cả tháng nhuận) và **Ghi chú riêng tư** ngay từ lúc mở khung **`\"Thêm mối quan hệ mới\"`**, hoặc cập nhật bất cứ lúc nào qua nút **`\"Chỉnh sửa\"`** (mở khung **`\"Chỉnh sửa hồ sơ\"`**) và khu vực chi tiết bên phải để Memoha tự động tính ngày nhắc nhở hằng năm.\"*"
  },
  {
    "step": 6,
    "code": "STEP_06_REL_LIKES_TABOOS",
    "route": "/relationships",
    "anchor": "rel-likes-taboos",
    "title": "🏷️ Ghi nhớ Sở thích (LIKE) & Điều kiêng kỵ (TABOO)",
    "description": "*\"Đừng để mình vô tình tặng nhầm món người ấy dị ứng! Các thẻ **Sở thích (`LIKE`)** (như *Trà hoa cúc, Màu be, Sách trinh thám*) và **Điều kiêng kỵ (`TABOO`)** (như *Dị ứng hải sản, Không thích mùi nước hoa nồng*) đều có sẵn dưới dạng trường tùy chọn ngay trong khung **`\"Thêm mối quan hệ mới\"`** và **`\"Chỉnh sửa hồ sơ\"`**, hoặc bạn có thể thêm/xóa nhanh trực tiếp tại khung chi tiết bên phải. Khi gợi ý quà, Memoha sẽ ưu tiên món hợp gu và **loại trừ 100%** mọi món nằm trong danh sách kiêng kỵ.\"*"
  },
  {
    "step": 7,
    "code": "STEP_07_REL_GREETING_QUIZ",
    "route": "/relationships",
    "anchor": "rel-greeting-quiz-actions",
    "title": "✨ Viết lời chúc đúng xưng hô & Trắc nghiệm chọn quà 1 phút",
    "description": "*\"Hai trợ thủ đắc lực dành riêng cho từng người thân của bạn:\\n• **Viết lời chúc AI:** Tự động soạn lời chúc theo đúng vai vế xưng hô Việt Nam (*Con – Mẹ, Anh – Em, Mình – Bạn...*), lồng ghép sở thích và kỷ niệm chung với 3 văn phong *Ấm áp, Trang trọng, Hài hước*.\\n• **Trắc nghiệm 1 phút:** Chỉ với 4 câu hỏi nhanh về độ tuổi, lối sống, ngân sách và dịp lễ, hệ thống sẽ chấm điểm chọn ngay món quà hợp ý nhất hoặc tạo **Thiệp chọn quà bí mật (ẩn 100% giá tiền)** gửi cho người ấy tự chọn!\"*"
  },
  {
    "step": 8,
    "code": "STEP_08_INT_JOURNAL_OVERVIEW",
    "route": "/interactions",
    "anchor": "int-journal-overview",
    "title": "📖 Nhật ký tương tác — Giữ lửa cho mọi mối quan hệ",
    "description": "*\"Tình cảm bền chặt nhờ những lần hỏi thăm nho nhỏ. Màn hình **Nhật ký tương tác** giúp bạn lưu lại mọi khoảnh khắc trò chuyện, gặp gỡ theo dòng thời gian. Đặc biệt, kỷ niệm gần nhất lưu tại đây sẽ được dùng để cá nhân hóa lời chúc và tính toán độ ấm mối quan hệ trên Dashboard.\"*"
  },
  {
    "step": 9,
    "code": "STEP_09_INT_TYPES_MANAGE",
    "route": "/interactions",
    "anchor": "int-types-btn",
    "title": "☕ Tùy biến các Kiểu tương tác của riêng bạn",
    "description": "*\"Bấm vào **`Kiểu tương tác`** để xem và quản lý các hình thức kết nối như *Cà phê, Gọi điện, Nhắn tin, Dùng bữa, Đi dạo...* Bạn có thể tự thêm kiểu tương tác mới kèm biểu tượng sinh động phù hợp với thói quen giao tiếp của mình.\"*"
  },
  {
    "step": 10,
    "code": "STEP_10_INT_ADD_ACTION",
    "route": "/interactions",
    "anchor": "int-add-btn",
    "title": "✍️ Ghi nhanh một cuộc trò chuyện vừa diễn ra",
    "description": "*\"Sau một buổi hẹn cà phê hay một cuộc gọi hỏi thăm, hãy bấm **`Thêm tương tác`** để chọn người tham gia, kiểu tương tác và ghi lại vài dòng cảm xúc hoặc điều người ấy vừa tình cờ chia sẻ trước khi bạn quên mất nhé!\"*"
  },
  {
    "step": 11,
    "code": "STEP_11_EVT_OVERVIEW_TYPES",
    "route": "/events",
    "anchor": "evt-types-btn",
    "title": "🎉 Quản lý Sự kiện/Dịp lễ & Danh mục Loại dịp lễ",
    "description": "*\"Màn hình **Sự kiện/dịp lễ** giúp bạn quản lý tập trung mọi cột mốc quan trọng trong năm. Hệ thống đã có sẵn các loại dịp phổ biến (*Sinh nhật, Kỷ niệm, Cuộc hẹn, Ngày lễ*) và bạn có thể bấm nút **`Loại dịp lễ`** để tự tạo thêm các loại dịp đặc thù của gia đình mình (như *Ngày giỗ, Họp mặt đầu xuân, Kỷ niệm ngày cưới*).\"*"
  },
  {
    "step": 12,
    "code": "STEP_12_EVT_ADD_ACTION",
    "route": "/events",
    "anchor": "evt-add-btn",
    "title": "🗓️ Thêm sự kiện mới (Hỗ trợ cả Lịch Dương & Lịch Âm)",
    "description": "*\"Bấm **`Thêm sự kiện`** để đặt lịch cho một dịp một lần hoặc lặp lại hằng năm theo **Dương lịch** hay **Âm lịch Việt Nam**. Bạn có thể gắn một hoặc nhiều người thân vào sự kiện và liên kết trực tiếp với món quà dự định chuẩn bị cho dịp đó.\"*"
  },
  {
    "step": 13,
    "code": "STEP_13_GIFT_SYSTEM_RECS",
    "route": "/gifts",
    "anchor": "gift-system-recommendations",
    "title": "🎁 Đề xuất quà tặng thông minh từ hệ thống",
    "description": "*\"Ngay đầu trang **Quà tặng**, Memoha tự động kết hợp dịp lễ sắp tới với thẻ Sở thích (`LIKE`) và loại trừ Điều kiêng kỵ (`TABOO`) của người nhận để gợi ý **Top 3 món quà phù hợp nhất**. Bạn có thể bấm **`+ Lưu ý tưởng`** để đưa ngay món quà ưng ý vào danh sách chuẩn bị của mình.\"*"
  },
  {
    "step": 14,
    "code": "STEP_14_GIFT_ADD_AND_LIST",
    "route": "/gifts",
    "anchor": "gift-add-and-list",
    "title": "💡 Quản lý Danh sách quà tặng & Tự thêm quà mới",
    "description": "*\"Khi bạn tình cờ thấy một món đồ người thương thích ở ngoài đời hoặc trên mạng, hãy bấm **`Thêm ý tưởng`** để lưu lại tên quà, đường dẫn, mức giá, người nhận và dịp tặng. Toàn bộ quà của bạn được quản lý tập trung tại **Danh sách ý tưởng** kèm cảnh báo tự động nếu bạn vô tình chọn trùng món quà đã từng tặng người đó trước đây.\"*"
  },
  {
    "step": 15,
    "code": "STEP_15_GIFT_STATUS_BOARD",
    "route": "/gifts/board",
    "anchor": "gift-status-board",
    "title": "📋 Màn hình Trạng thái quà tặng (3 giai đoạn trực quan)",
    "description": "*\"Chuyển sang **Bảng trạng thái quà** (hoặc nút *Bảng kéo thả Kanban*), toàn bộ quà tặng của bạn được chia rõ thành 3 cột theo đúng tiến độ chuẩn bị:\\n1. **💡 Ý tưởng:** Những món bạn đang cân nhắc.\\n2. **📦 Đang chuẩn bị:** Những món đã đặt mua hoặc đang gói.\\n3. **🎁 Đã tặng:** Những món đã trao tận tay người thương.\"*"
  },
  {
    "step": 16,
    "code": "STEP_16_GIFT_KANBAN_DRAGDROP",
    "route": "/gifts/board",
    "anchor": "gift-kanban-dragdrop",
    "title": "🖐️ Kéo thả thẻ quà trên bảng Kanban để cập nhật trạng thái",
    "description": "*\"Để đổi trạng thái một món quà, bạn chỉ cần **nhấn giữ và kéo – thả thẻ quà** từ cột **Ý tưởng** sang **Đang chuẩn bị**, rồi sang **Đã tặng** (hoặc bấm nút chuyển trạng thái nhanh ngay trên thẻ). Khi kéo sang cột **Đã tặng**, Memoha sẽ lưu lại ngày trao quà và nhắc bạn hỏi thăm cảm nhận của người nhận sau đó!\"*"
  },
  {
    "step": 17,
    "code": "STEP_17_PLACES_RECOMMENDATIONS",
    "route": "/places",
    "anchor": "places-ai-recommendations",
    "title": "📍 Gợi ý điểm hẹn hò & ăn tối chuẩn gu không lo kẹt ý tưởng",
    "description": "*\"Không còn cảnh băn khoăn 'Hôm nay ăn gì, đi đâu?'. Memoha tự động kết hợp sở thích và loại trừ 100% điều kiêng kỵ (`TABOO`) của người thương để đề xuất Top 3 địa điểm ăn tối, cafe hoàn hảo nhất.\n\nĐặc biệt: Bạn có thể bấm ngay nút **`➕ Đưa vào lịch hẹn`** để chuyển địa điểm này thẳng vào kế hoạch hẹn hò lãng mạn tại màn hình `/dates` chỉ với 1 chạm!\"*",
    "placement": "bottom"
  },
  {
    "step": 18,
    "code": "STEP_18_PLACES_PRIVATE_AND_ADD",
    "route": "/places",
    "anchor": "places-my-private-list",
    "title": "📔 Sổ tay địa điểm riêng — Giữ lại những quán 'tủ' của hai người",
    "description": "*\"Mỗi lần phát hiện một góc quán êm đềm hay món đồ uống nàng mê đắm, hãy bấm **`+ Thêm địa điểm`** để lưu lại vào sổ tay riêng tư.\n\nBạn có thể ghi lại bàn ngồi yêu thích, mức giá trung bình và những lưu ý nhỏ mà chỉ hai người biết với nhau — hoàn toàn bảo mật và chỉ hiển thị trong tài khoản của bạn.\"*",
    "placement": "top"
  },
  {
    "step": 19,
    "code": "STEP_19_PLACES_COMMUNITY_SHARE",
    "route": "/places",
    "anchor": "places-community-stories",
    "title": "✨ Khám phá câu chuyện hẹn hò & Chia sẻ trải nghiệm văn minh",
    "description": "*\"Tham khảo những bài viết review chân thực từ các thành viên khác để tìm cảm hứng cho dịp kỷ niệm sắp tới.\n\nBạn cũng có thể bấm **`✍️ Chia sẻ địa điểm & viết bài review`** để chia sẻ kinh nghiệm hẹn hò của mình đến cộng đồng. Mọi bài viết đều có cam kết tôn trọng quyền riêng tư và được kiểm duyệt chu đáo trước khi đăng tải.\"*",
    "placement": "top"
  },
  {
    "step": 20,
    "code": "STEP_20_SET_PROPOSAL_CARDS",
    "route": "/settings",
    "anchor": "settings-privacy-cards",
    "title": "🛡️ Thẻ nhận đề xuất quà tặng & Quyền riêng tư tự chủ",
    "description": "*\"Tại trang **Cài đặt cá nhân**, quyền riêng tư của bạn luôn được đặt lên hàng đầu. Các thẻ **Cá nhân hóa gợi ý quà tặng** (dùng sở thích/kiêng kỵ bạn lưu để chấm điểm quà) và **Nhận email gợi ý quà tặng** đều được **mặc định tắt** để tôn trọng sự yên tĩnh của bạn. Bạn có thể chủ động tích chọn bật ngay tại đây nếu muốn nhận gợi ý, hoặc bật/tắt lại bất cứ lúc nào.\"*",
    "placement": "top"
  },
  {
    "step": 21,
    "code": "STEP_21_SET_GMAIL_OFFSETS",
    "route": "/settings",
    "anchor": "settings-gmail-offsets",
    "title": "📬 Bật lịch nhắc Gmail & Cấu hình các mốc ngày nhận thông báo",
    "description": "*\"Cuối cùng, tại mục **Nhắc lịch & Gmail**, nếu bạn muốn nhận thư nhắc trước các dịp sinh nhật, kỷ niệm qua hộp thư của mình:\n1. Hãy chủ động bật công tắc **`Nhắc lịch qua email`**.\n2. Ở khung **`Mốc nhắc trước`** bên dưới, bạn có thể giữ 3 mốc vàng mặc định (**`14 ngày`**, **`7 ngày`**, **`1 ngày`**) hoặc tự thêm/xóa tối đa 5 mốc từ `1 – 90 ngày` (ví dụ thêm mốc **`3 ngày`**) rồi bấm **`Lưu mốc nhắc`**.\n\nBạn đã sẵn sàng bắt đầu chăm sóc khu vườn kết nối của riêng mình rồi đấy!\"*",
    "placement": "top"
  }
];

export const TOTAL_SCREENS = 7;

/**
 * src/utils/study-materials.js
 * Danh mục 45 ấn phẩm số (Tài liệu, Ebook PDF, Bộ từ vựng & Bộ đề dự đoán IELTS 2026)
 * Kết hợp cùng 5 Khóa học IELTS + 2 Gói Thành viên Pro = 52 sản phẩm/dịch vụ số trên EduPrep VN.
 */

const SAMPLE_PDF_KEYS = [
  'c1-l1', 'c1-l2', 'c1-l3', 'c1-l4',
  'c2-l1', 'c2-l2', 'c2-l3', 'c2-l4',
  'c3-l1', 'c3-l2', 'c3-l3', 'c3-l4', 'c3-l5',
  'c4-l1', 'c4-l2', 'c4-l3', 'c4-l4', 'c4-l5',
  'c5-l1', 'c5-l2', 'c5-l3', 'c5-l4', 'c5-l5'
];

const RAW_MATERIALS = [
  // ==================== 1. IELTS WRITING (8 ấn phẩm) ====================
  {
    id: 'm01',
    title: 'Ebook 60 Bài mẫu IELTS Writing Task 2 Band 8.0+ (Kèm phân tích từ vựng)',
    category: 'IELTS Writing',
    level: '6.5 – 8.0+',
    format: 'Ebook PDF',
    pages: 148,
    price: 199000,
    author: 'ThS. Nguyễn Minh Anh (IELTS 8.5)',
    description: 'Tuyển tập 60 bài luận Task 2 mới nhất theo 10 chủ đề trọng tâm (Education, AI, Environment, Health...) kèm giải thích cấu trúc ăn điểm Coherence & Lexical Resource.'
  },
  {
    id: 'm02',
    title: 'Cẩm nang IELTS Writing Task 1 Academic: 7 Dạng biểu đồ & Bản đồ',
    category: 'IELTS Writing',
    level: '5.5 – 7.5',
    format: 'Ebook PDF',
    pages: 112,
    price: 159000,
    author: 'ThS. Nguyễn Minh Anh (IELTS 8.5)',
    description: 'Hệ thống công thức viết Overview sắc nét, nhóm số liệu thông minh cho Line, Bar, Pie, Table, Process và Map kèm 35 bài mẫu có chấm chữa.'
  },
  {
    id: 'm03',
    title: 'Sổ tay Paraphrasing & Cấu trúc Câu phức Ăn điểm Writing 7.0+',
    category: 'IELTS Writing',
    level: '5.0 – 7.0',
    format: 'Ebook PDF',
    pages: 86,
    price: 119000,
    author: 'Cô Trần Thảo Vy (IELTS 8.0)',
    description: 'Tổng hợp 250 cặp diễn đạt học thuật thay thế từ vựng phổ thông và 30 mẫu câu đảo ngữ, mệnh đề quan hệ rút gọn dùng ngay trong phòng thi.'
  },
  {
    id: 'm04',
    title: 'Bộ Khung Lập luận (Idea Bank) cho 15 Chủ đề Khó IELTS Writing Task 2',
    category: 'IELTS Writing',
    level: '6.0 – 7.5',
    format: 'PDF + Mindmap',
    pages: 94,
    price: 139000,
    author: 'ThS. Lê Hoàng Nam (IELTS 8.5)',
    description: 'Giải quyết triệt để tình trạng bí ý tưởng trong phòng thi bằng sơ đồ tư duy nguyên nhân – hệ quả – giải pháp song ngữ Anh–Việt.'
  },
  {
    id: 'm05',
    title: 'IELTS Writing cho Người mới bắt đầu: Từ Câu đơn đến Đoạn văn Chuẩn 5.5',
    category: 'IELTS Writing',
    level: 'Mất gốc – 5.5',
    format: 'Ebook PDF',
    pages: 78,
    price: 99000,
    author: 'Thầy Phạm Quốc Hưng (IELTS 8.0)',
    description: 'Hướng dẫn từng bước ghép câu, tránh 40 lỗi ngữ pháp phổ biến nhất của thí sinh Việt Nam và thực hành viết đoạn thân bài chuẩn PEEL.'
  },
  {
    id: 'm06',
    title: 'Tổng hợp 50 Đề thi thật IELTS Writing 2025–2026 & Bài chữa Band 8.5',
    category: 'IELTS Writing',
    level: '6.5 – 8.5',
    format: 'Bộ đề PDF + Giải chi tiết',
    pages: 164,
    price: 249000,
    author: 'Hội đồng Học thuật EduPrep VN',
    description: 'Cập nhật đề thi thật tại IDP & BC giai đoạn 2025–2026 với bài mẫu đối chiếu hai phiên bản Band 6.5 và Band 8.5 để thấy rõ sự khác biệt.'
  },
  {
    id: 'm07',
    title: 'Chuyên đề Cohesion & Coherence: Liên kết Đoạn văn Tự nhiên không Máy móc',
    category: 'IELTS Writing',
    level: '6.0 – 8.0',
    format: 'Ebook PDF',
    pages: 68,
    price: 89000,
    author: 'Cô Trần Thảo Vy (IELTS 8.0)',
    description: 'Cách thay thế các từ nối rập khuôn (Firstly, Moreover...) bằng phép quy chiếu (Referencing) và liên kết logic chuẩn tiêu chí giám khảo.'
  },
  {
    id: 'm08',
    title: 'Checklist Tự chấm & Sửa lỗi IELTS Writing theo 4 Tiêu chí Giám khảo',
    category: 'IELTS Writing',
    level: '5.5 – 7.5',
    format: 'PDF Thực hành',
    pages: 54,
    price: 69000,
    author: 'ThS. Nguyễn Minh Anh (IELTS 8.5)',
    description: 'Bộ 32 tiêu chí tự kiểm tra bài viết trong 5 phút cuối giờ giúp tăng tối thiểu 0.5 Band nhờ loại bỏ lỗi sai ngớ ngẩn về thì và mạo từ.'
  },

  // ==================== 2. IELTS READING (8 ấn phẩm) ====================
  {
    id: 'm09',
    title: 'Giải mã Dạng bài True / False / Not Given & Yes / No / Not Given',
    category: 'IELTS Reading',
    level: '5.0 – 7.5',
    format: 'Ebook PDF',
    pages: 96,
    price: 129000,
    author: 'ThS. Lê Hoàng Nam (IELTS 8.5)',
    description: 'Phân biệt chính xác ranh giới giữa False và Not Given qua 120 câu hỏi kinh điển, chỉ ra từ khóa bẫy định lượng và trạng từ tần suất.'
  },
  {
    id: 'm10',
    title: 'Chiến thuật Matching Headings & Matching Information Đạt 35+/40 Câu',
    category: 'IELTS Reading',
    level: '5.5 – 8.0',
    format: 'Ebook PDF',
    pages: 104,
    price: 139000,
    author: 'ThS. Lê Hoàng Nam (IELTS 8.5)',
    description: 'Kỹ thuật đọc câu chủ đề, loại trừ tiêu đề nhiễu và quản lý thời gian 20 phút mỗi Passage hiệu quả.'
  },
  {
    id: 'm11',
    title: 'Bộ Giải chi tiết Cambridge IELTS 18 & 19 Reading (Kèm Bảng Synonym)',
    category: 'IELTS Reading',
    level: '5.5 – 8.0+',
    format: 'Bộ đề PDF + Giải chi tiết',
    pages: 186,
    price: 229000,
    author: 'Hội đồng Học thuật EduPrep VN',
    description: 'Trích dẫn chính xác vị trí đáp án từng dòng trong bài đọc, dịch nghĩa học thuật và tổng hợp bảng từ đồng nghĩa xuất hiện trong đề.'
  },
  {
    id: 'm12',
    title: 'Bộ Giải chi tiết Cambridge IELTS 15, 16 & 17 Reading Toàn tập',
    category: 'IELTS Reading',
    level: '5.0 – 7.5',
    format: 'Bộ đề PDF + Giải chi tiết',
    pages: 210,
    price: 249000,
    author: 'Hội đồng Học thuật EduPrep VN',
    description: 'Phân tích toàn bộ 12 đề Reading chuẩn Cambridge kèm ghi chú bẫy Paraphrase cho cả Passage 1, 2 và 3.'
  },
  {
    id: 'm13',
    title: 'Luyện tốc độ Skimming & Scanning cho IELTS Reading Band 6.5+',
    category: 'IELTS Reading',
    level: '4.5 – 6.5',
    format: 'PDF Thực hành',
    pages: 82,
    price: 99000,
    author: 'Cô Đỗ Lan Phương (IELTS 8.0)',
    description: '25 bài tập bấm giờ rèn mắt tìm thông tin định vị (tên riêng, năm, thuật ngữ) giúp rút ngắn 30% thời gian đọc hiểu.'
  },
  {
    id: 'm14',
    title: 'Chinh phục Passage 3 IELTS Reading: 20 Bài đọc Học thuật Độ khó Cao',
    category: 'IELTS Reading',
    level: '7.0 – 8.5+',
    format: 'Bộ đề PDF + Giải chi tiết',
    pages: 138,
    price: 189000,
    author: 'ThS. Lê Hoàng Nam (IELTS 8.5)',
    description: 'Tuyển chọn 20 Passage 3 thuộc các chủ đề Tâm lý học, Khảo cổ học, Khoa học nhận thức dành riêng cho mục tiêu Reading 8.0–9.0.'
  },
  {
    id: 'm15',
    title: 'IELTS Reading Nền tảng: Phân tích Cấu trúc Câu dài & Mệnh đề Phức',
    category: 'IELTS Reading',
    level: 'Mất gốc – 5.0',
    format: 'Ebook PDF',
    pages: 76,
    price: 89000,
    author: 'Thầy Phạm Quốc Hưng (IELTS 8.0)',
    description: 'Phương pháp tách chủ ngữ – động từ chính trong các câu văn học thuật dài 3–4 dòng giúp hiểu ý nhanh không cần tra từng từ.'
  },
  {
    id: 'm16',
    title: 'Tổng hợp 500 Cặp từ Paraphrase Kinh điển Xuất hiện Nhiều nhất Reading',
    category: 'IELTS Reading',
    level: '5.5 – 8.0',
    format: 'Flashcard + PDF',
    pages: 72,
    price: 109000,
    author: 'Cô Đỗ Lan Phương (IELTS 8.0)',
    description: 'Bảng đối chiếu trực quan từ ngữ trong câu hỏi và cách diễn đạt tương đương trong bài đọc thật.'
  },

  // ==================== 3. IELTS SPEAKING (8 ấn phẩm) ====================
  {
    id: 'm17',
    title: 'Bộ Đề Dự đoán IELTS Speaking Forecast Quý 1–2/2026 (Part 1, 2, 3)',
    category: 'IELTS Speaking',
    level: '5.5 – 8.0+',
    format: 'Bộ đề PDF + Giải chi tiết',
    pages: 168,
    price: 219000,
    author: 'Thầy David Trần (IELTS 8.5)',
    description: 'Cập nhật đầy đủ 55 chủ đề Cue Card Part 2 và bộ câu hỏi thảo luận Part 3 đang ra trong kỳ thi thật 2026 kèm bài mẫu tự nhiên.'
  },
  {
    id: 'm18',
    title: 'Kỹ thuật Mở rộng Câu trả lời Speaking Part 1 & Part 3 theo Công thức A.R.E.A',
    category: 'IELTS Speaking',
    level: '5.0 – 7.5',
    format: 'Ebook PDF',
    pages: 88,
    price: 119000,
    author: 'Thầy David Trần (IELTS 8.5)',
    description: 'Tránh trả lời cụt ngủn bằng khung tư duy 4 bước (Answer – Reason – Example – Alternative) áp dụng cho mọi câu hỏi bất ngờ.'
  },
  {
    id: 'm19',
    title: 'Sơ đồ Tư duy (Mindmap) Gộp đề Speaking Part 2: 10 Câu chuyện cho 50 Đề',
    category: 'IELTS Speaking',
    level: '5.5 – 7.5',
    format: 'PDF + Mindmap',
    pages: 92,
    price: 149000,
    author: 'Cô Trần Thảo Vy (IELTS 8.0)',
    description: 'Phương pháp gộp chủ đề Miêu tả Người – Vật – Địa điểm – Sự kiện giúp giảm 70% khối lượng học thuộc mà vẫn nói trôi chảy 2 phút.'
  },
  {
    id: 'm20',
    title: '180 Idioms & Phrasal Verbs Tự nhiên Ăn điểm IELTS Speaking 7.5+',
    category: 'IELTS Speaking',
    level: '6.5 – 8.5',
    format: 'Flashcard + PDF',
    pages: 84,
    price: 129000,
    author: 'Thầy David Trần (IELTS 8.5)',
    description: 'Chỉ tuyển chọn thành ngữ bản xứ dùng đúng ngữ cảnh hội thoại, tránh các cụm sáo rỗng bị giám khảo đánh giá học vẹt.'
  },
  {
    id: 'm21',
    title: 'Cẩm nang Chuẩn hóa Phát âm 44 Âm IPA, Trọng âm & Ngữ điệu Speaking',
    category: 'IELTS Speaking',
    level: 'Mất gốc – 5.5',
    format: 'PDF + Audio',
    pages: 74,
    price: 109000,
    author: 'Thầy Phạm Quốc Hưng (IELTS 8.0)',
    description: 'Khắc phục lỗi mất âm cuối (ending sounds), nối âm và ngữ điệu đều đều giúp cải thiện nhanh tiêu chí Pronunciation.'
  },
  {
    id: 'm22',
    title: 'Bộ Câu hỏi & Mẫu trả lời Band 8.0+ cho 12 Chủ đề Trừu tượng Part 3',
    category: 'IELTS Speaking',
    level: '7.0 – 8.5+',
    format: 'Ebook PDF',
    pages: 118,
    price: 169000,
    author: 'Thầy David Trần (IELTS 8.5)',
    description: 'Chinh phục các câu hỏi phân tích xã hội, công nghệ, toàn cầu hóa và chính sách công ở Part 3 với lập luận sắc bén.'
  },
  {
    id: 'm23',
    title: '30 Bài tập Phản xạ Nói Tiếng Anh 15 Phút/Ngày cho Người Mất gốc',
    category: 'IELTS Speaking',
    level: 'Mất gốc – 4.5',
    format: 'PDF + Audio',
    pages: 64,
    price: 79000,
    author: 'Cô Đỗ Lan Phương (IELTS 8.0)',
    description: 'Lộ trình Shadowing và tự ghi âm 30 ngày giúp hết ngại nói, hình thành phản xạ tư duy trực tiếp bằng tiếng Anh.'
  },
  {
    id: 'm24',
    title: 'Bộ Cụm từ Câu giờ (Fillers) & Xử lý Tình huống Khi Quên ý trong Phòng thi',
    category: 'IELTS Speaking',
    level: '5.0 – 7.5',
    format: 'Ebook PDF',
    pages: 48,
    price: 59000,
    author: 'Cô Trần Thảo Vy (IELTS 8.0)',
    description: 'Cách giữ độ trôi chảy (Fluency) mượt mà khi gặp câu hỏi lạ mà không bị ngập ngừng "à, ờ".'
  },

  // ==================== 4. IELTS LISTENING (7 ấn phẩm) ====================
  {
    id: 'm25',
    title: 'Lộ trình Nghe Chép Chính tả (Dictation) 30 Ngày Tăng 1.5 Band Listening',
    category: 'IELTS Listening',
    level: '4.0 – 6.5',
    format: 'PDF + Audio',
    pages: 102,
    price: 149000,
    author: 'Cô Đỗ Lan Phương (IELTS 8.0)',
    description: '30 bài nghe chép tăng dần tốc độ kèm Transcript đánh dấu nối âm, nuốt âm và bài tập điền từ thực tế.'
  },
  {
    id: 'm26',
    title: 'Chinh phục Dạng bài Map & Diagram Labelling IELTS Listening Section 2',
    category: 'IELTS Listening',
    level: '5.0 – 7.5',
    format: 'PDF + Audio',
    pages: 78,
    price: 119000,
    author: 'Cô Đỗ Lan Phương (IELTS 8.0)',
    description: 'Bộ 60 cụm từ chỉ phương hướng, vị trí địa lý và 25 bài tập bản đồ thực chiến giúp không bao giờ bị lạc hướng khi nghe.'
  },
  {
    id: 'm27',
    title: 'Bắt bài 15 Loại Bẫy Đánh lạc hướng (Distractors) trong IELTS Listening',
    category: 'IELTS Listening',
    level: '5.5 – 8.0',
    format: 'Ebook PDF',
    pages: 84,
    price: 129000,
    author: 'ThS. Lê Hoàng Nam (IELTS 8.5)',
    description: 'Phân tích chi tiết các tình huống nhân vật tự sửa thông tin (self-correction), phủ định ngầm và bẫy số liệu ngày tháng.'
  },
  {
    id: 'm28',
    title: 'Chuyên sâu Listening Section 3 & 4: Nghe Bài giảng Học thuật Đạt 8.0+',
    category: 'IELTS Listening',
    level: '6.5 – 8.5+',
    format: 'PDF + Audio',
    pages: 126,
    price: 179000,
    author: 'ThS. Lê Hoàng Nam (IELTS 8.5)',
    description: 'Kỹ năng theo dõi cuộc thảo luận nhóm nhiều giọng (Anh, Úc, Mỹ) và bắt từ khóa Signposting trong bài giảng đại học.'
  },
  {
    id: 'm29',
    title: '1.000 Từ vựng Hay sai Chính tả nhất trong IELTS Listening Section 1 & 4',
    category: 'IELTS Listening',
    level: '4.5 – 7.5',
    format: 'Flashcard + PDF',
    pages: 66,
    price: 79000,
    author: 'Thầy Phạm Quốc Hưng (IELTS 8.0)',
    description: 'Tổng hợp đầy đủ danh từ số nhiều, tên môn học, địa danh, nghề nghiệp dễ viết sai chính tả làm mất điểm oan.'
  },
  {
    id: 'm30',
    title: 'Bộ Đề Luyện Nghe Multiple Choice & Matching IELTS Listening (Có Transcript)',
    category: 'IELTS Listening',
    level: '6.0 – 8.0',
    format: 'Bộ đề PDF + Giải chi tiết',
    pages: 114,
    price: 159000,
    author: 'Hội đồng Học thuật EduPrep VN',
    description: '20 bài tập chuyên trị 2 dạng bài khó nhất trong đề Listening kèm phân tích lý do loại đáp án gây nhiễu.'
  },
  {
    id: 'm31',
    title: 'Nghe Hiểu Nền tảng cho Người Mất gốc: Số đếm, Đánh vần & Hội thoại Đời sống',
    category: 'IELTS Listening',
    level: 'Mất gốc – 4.5',
    format: 'PDF + Audio',
    pages: 58,
    price: 69000,
    author: 'Thầy Phạm Quốc Hưng (IELTS 8.0)',
    description: 'Làm chủ trọn vẹn 10/10 câu Listening Section 1 với các bài tập số điện thoại, mã bưu chính, tên riêng và giá tiền.'
  },

  // ==================== 5. TỪ VỰNG & NGỮ PHÁP (7 ấn phẩm) ====================
  {
    id: 'm32',
    title: '1.500 Từ vựng IELTS Academic Cốt lõi (Theo 20 Chủ đề + Phiên âm IPA)',
    category: 'Từ vựng & Ngữ pháp',
    level: '5.5 – 7.5',
    format: 'Flashcard + PDF',
    pages: 156,
    price: 179000,
    author: 'Hội đồng Học thuật EduPrep VN',
    description: 'Mỗi từ đều có phiên âm IPA, loại từ, ví dụ ngữ cảnh IELTS và họ từ (word family) giúp ứng dụng ngay cho cả 4 kỹ năng.'
  },
  {
    id: 'm33',
    title: 'Ngữ pháp Tiếng Anh cho Người Mất gốc: 12 Thì & 10 Chuyên đề Cốt lõi',
    category: 'Từ vựng & Ngữ pháp',
    level: 'Mất gốc – 4.5',
    format: 'Ebook PDF',
    pages: 124,
    price: 119000,
    author: 'Thầy Phạm Quốc Hưng (IELTS 8.0)',
    description: 'Giải thích dễ hiểu bằng sơ đồ trục thời gian, đi kèm 400 câu bài tập trắc nghiệm có đáp án và giải thích chi tiết.'
  },
  {
    id: 'm34',
    title: 'Collocations in Use cho IELTS 7.0+: 600 Cụm từ Học thuật Ăn điểm',
    category: 'Từ vựng & Ngữ pháp',
    level: '6.5 – 8.0+',
    format: 'Ebook PDF',
    pages: 110,
    price: 149000,
    author: 'ThS. Nguyễn Minh Anh (IELTS 8.5)',
    description: 'Tổng hợp các kết hợp từ tự nhiên chuẩn bản xứ (make a concerted effort, pose a severe threat...) thay thế lối dịch word-by-word.'
  },
  {
    id: 'm35',
    title: 'Ngữ pháp Nâng cao cho Band 7.5+: Đảo ngữ, Câu chẻ, Phân từ & Giả định',
    category: 'Từ vựng & Ngữ pháp',
    level: '7.0 – 8.5+',
    format: 'Ebook PDF',
    pages: 98,
    price: 139000,
    author: 'ThS. Nguyễn Minh Anh (IELTS 8.5)',
    description: 'Nâng cấp tiêu chí Grammatical Range & Accuracy trong cả Writing và Speaking bằng 25 cấu trúc ngữ pháp bậc cao.'
  },
  {
    id: 'm36',
    title: 'Bảng 300 Word Families & Tiền tố – Hậu tố Đoán nghĩa Từ vựng Học thuật',
    category: 'Từ vựng & Ngữ pháp',
    level: '5.0 – 7.5',
    format: 'Flashcard + PDF',
    pages: 70,
    price: 89000,
    author: 'Cô Trần Thảo Vy (IELTS 8.0)',
    description: 'Học 1 gốc từ biết 4–5 từ liên quan và rèn kỹ năng đoán nghĩa từ lạ trong bài đọc học thuật.'
  },
  {
    id: 'm37',
    title: 'Sổ tay Phân biệt 120 Cặp từ Dễ nhầm lẫn (Confusing Words) trong IELTS',
    category: 'Từ vựng & Ngữ pháp',
    level: '4.5 – 7.0',
    format: 'Ebook PDF',
    pages: 62,
    price: 69000,
    author: 'Cô Đỗ Lan Phương (IELTS 8.0)',
    description: 'Phân biệt sắc thái nghĩa giữa affect/effect, economic/economical, raise/rise, historic/historical kèm bài tập ngắn.'
  },
  {
    id: 'm38',
    title: 'Hệ thống Giới từ, Mạo từ & Sự hòa hợp Chủ – Vị Chuẩn Xác 100%',
    category: 'Từ vựng & Ngữ pháp',
    level: 'Mất gốc – 6.0',
    format: 'PDF Thực hành',
    pages: 68,
    price: 79000,
    author: 'Thầy Phạm Quốc Hưng (IELTS 8.0)',
    description: 'Loại bỏ hoàn toàn các lỗi ngữ pháp nền tảng khiến điểm Writing bị kẹt ở mức 5.5–6.0.'
  },

  // ==================== 6. BỘ ĐỀ DỰ ĐOÁN 2026 (7 ấn phẩm) ====================
  {
    id: 'm39',
    title: 'Bộ 10 Đề Thi thử IELTS Full 4 Kỹ năng Chuẩn Format Máy tính 2026',
    category: 'Bộ đề Dự đoán 2026',
    level: '5.5 – 8.0+',
    format: 'Bộ đề PDF + Giải chi tiết',
    pages: 240,
    price: 299000,
    author: 'Hội đồng Học thuật EduPrep VN',
    description: '10 bộ đề hoàn chỉnh mô phỏng 100% độ khó bài thi IELTS trên máy tính năm 2026, kèm đáp án chi tiết, bài mẫu Writing & Speaking.'
  },
  {
    id: 'm40',
    title: 'Bộ Đề Tổng ôn Cấp tốc 14 Ngày Trước Kỳ thi IELTS (Target 6.5+)',
    category: 'Bộ đề Dự đoán 2026',
    level: '5.5 – 7.0',
    format: 'Bộ đề PDF + Giải chi tiết',
    pages: 152,
    price: 199000,
    author: 'Hội đồng Học thuật EduPrep VN',
    description: 'Kế hoạch chạy nước rút 14 ngày gồm 5 đề trọng tâm, bảng công thức ôn nhanh và chiến thuật phân bổ thời gian trong phòng thi.'
  },
  {
    id: 'm41',
    title: 'Tuyển tập Đề thi IELTS Thật Tháng 1–12/2025 (4 Kỹ năng + Giải chi tiết)',
    category: 'Bộ đề Dự đoán 2026',
    level: '6.0 – 8.5',
    format: 'Bộ đề PDF + Giải chi tiết',
    pages: 224,
    price: 269000,
    author: 'Hội đồng Học thuật EduPrep VN',
    description: 'Tổng hợp xu hướng ra đề mới nhất của năm 2025 giúp nhận diện các chủ đề lặp lại và định hướng ôn tập cho năm 2026.'
  },
  {
    id: 'm42',
    title: 'Bộ 8 Mini-Test Kiểm tra Tiến độ IELTS Theo Từng Band (4.0 → 7.5+)',
    category: 'Bộ đề Dự đoán 2026',
    level: '4.0 – 7.5+',
    format: 'PDF Thực hành',
    pages: 96,
    price: 119000,
    author: 'ThS. Lê Hoàng Nam (IELTS 8.5)',
    description: '8 bài test ngắn 30 phút đánh giá định kỳ sự tiến bộ sau mỗi 2 tuần học kèm thang quy đổi điểm Band chuẩn.'
  },
  {
    id: 'm43',
    title: 'Cẩm nang Chiến thuật Thi IELTS trên Máy tính (Computer-Delivered 2026)',
    category: 'Bộ đề Dự đoán 2026',
    level: 'Mọi trình độ',
    format: 'Ebook PDF',
    pages: 52,
    price: 49000,
    author: 'Hội đồng Học thuật EduPrep VN',
    description: 'Hướng dẫn tận dụng tính năng Highlight, Notes, đếm từ Writing, phím tắt Copy/Paste và quản lý áp lực phòng thi máy tính.'
  },
  {
    id: 'm44',
    title: 'Bộ 6 Đề Luyện Chuyên sâu Mục tiêu Band 7.5 – 8.5+ (Hardcore Pack)',
    category: 'Bộ đề Dự đoán 2026',
    level: '7.0 – 8.5+',
    format: 'Bộ đề PDF + Giải chi tiết',
    pages: 176,
    price: 259000,
    author: 'ThS. Nguyễn Minh Anh & Thầy David Trần',
    description: 'Thiết kế ở mức độ khó hơn đề thật 15% giúp học viên Band 7.0+ phá trần điểm số và tự tin bứt lên 8.0–8.5.'
  },
  {
    id: 'm45',
    title: 'Bộ Đề Chẩn đoán Lỗ hổng Kiến thức IELTS & Sổ tay Lập Kế hoạch Tự học 90 Ngày',
    category: 'Bộ đề Dự đoán 2026',
    level: 'Mất gốc – 6.5',
    format: 'PDF Thực hành',
    pages: 88,
    price: 99000,
    author: 'Hội đồng Học thuật EduPrep VN',
    description: 'Bao gồm bài test chẩn đoán 4 kỹ năng, bảng theo dõi thói quen học tập 90 ngày và biểu mẫu ghi chú lỗi sai cá nhân.'
  }
];

const IELTS_STUDY_MATERIALS = RAW_MATERIALS.map((item, index) => ({
  ...item,
  productType: 'material',
  samplePdfKey: SAMPLE_PDF_KEYS[index % SAMPLE_PDF_KEYS.length]
}));

module.exports = {
  IELTS_STUDY_MATERIALS
};

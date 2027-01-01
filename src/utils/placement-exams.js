/**
 * src/utils/placement-exams.js
 * 3 bộ đề Kiểm tra trình độ IELTS đầu vào (Placement Test chuẩn SEO).
 * Mỗi đề gồm 8 câu hỏi tăng dần độ khó từ Mất gốc (0-3.0) -> 4.0 -> 4.0-6.5 -> 6.5-7.5 -> 7.5+
 * để hệ thống tự đánh giá Band hiện tại và đề xuất đúng 1 trong 5 khóa học IELTS.
 */
const IELTS_PLACEMENT_EXAMS = [
  {
    id: 'exam-ielts-placement-01',
    title: 'Bài Test Trình Độ IELTS Đầu Vào Tổng Hợp 2026',
    slug: 'de-thi-thu-ielts-dau-vao-2026',
    category: 'IELTS Placement Test',
    targetKeyword: 'IELTS',
    durationMinutes: 12,
    seoDescription:
      'Làm bài test trình độ IELTS đầu vào miễn phí (8 câu từ cơ bản đến nâng cao), chấm điểm tức thì và tự động xếp Band gợi ý đúng lộ trình trong 5 khóa IELTS.',
    questions: [
      {
        id: 'pq1',
        question: '[Nền tảng] She ____ to the library every Saturday morning to practice English.',
        options: ['go', 'goes', 'going', 'is go'],
        answerIndex: 1,
        explanation: "Chủ ngữ số ít 'She' ở thì Hiện tại đơn (every Saturday) cần thêm '-es' -> 'goes'."
      },
      {
        id: 'pq2',
        question: '[Nền tảng] Cặp từ nào sau đây có nguyên âm dài /iː/ và nguyên âm ngắn /ɪ/?',
        options: ['cat / cut', 'sheep / ship', 'book / boot', 'pen / pan'],
        answerIndex: 1,
        explanation: "'sheep' /ʃiːp/ là nguyên âm dài còn 'ship' /ʃɪp/ là nguyên âm ngắn — kiến thức IPA cốt lõi."
      },
      {
        id: 'pq3',
        question: '[IELTS 4.0] Yesterday, while I ____ my homework, my friend called me.',
        options: ['do', 'did', 'was doing', 'have done'],
        answerIndex: 2,
        explanation: "Hành động đang diễn ra trong quá khứ ('was doing') thì một hành động khác xen vào ('called')."
      },
      {
        id: 'pq4',
        question: '[IELTS 4.0] The new public park is located ____ the city museum and the main station.',
        options: ['between', 'among', 'during', 'through'],
        answerIndex: 0,
        explanation: "Dùng 'between A and B' khi nói về vị trí nằm giữa 2 địa điểm cụ thể."
      },
      {
        id: 'pq5',
        question: '[IELTS 4.0–6.5] Despite ____ extensively for the presentation, he still felt nervous.',
        options: ['prepare', 'preparing', 'to prepare', 'prepared'],
        answerIndex: 1,
        explanation: "Sau giới từ nhượng bộ 'Despite' bắt buộc dùng Danh từ hoặc V-ing ('preparing')."
      },
      {
        id: 'pq6',
        question: '[IELTS 4.0–6.5] The number of students choosing online IELTS courses ____ risen sharply since 2024.',
        options: ['have', 'has', 'are', 'were'],
        answerIndex: 1,
        explanation: "Cấu trúc 'The number of + N số nhiều' luôn đi với động từ chia số ít -> 'has'."
      },
      {
        id: 'pq7',
        question: '[IELTS 6.5–7.5] Read: "Although early solar panels were costly, recent breakthroughs have made them economically viable." Ý chính tác giả muốn nhấn mạnh là gì?',
        options: [
          'Pin mặt trời hiện nay vẫn quá đắt đỏ',
          'Các đột phá gần đây giúp pin mặt trời có tính khả thi về kinh tế',
          'Năng lượng mặt trời không thay thế được nhiên liệu hóa thạch',
          'Chính phủ nên dừng trợ giá pin mặt trời'
        ],
        answerIndex: 1,
        explanation: "Mệnh đề sau 'Although' chỉ là thông tin nhượng bộ; trọng tâm nằm ở mệnh đề chính phía sau."
      },
      {
        id: 'pq8',
        question: '[IELTS 7.5+] Hardly ____ the new policy when public debate intensified across the nation.',
        options: [
          'the government had announced',
          'had the government announced',
          'did the government announced',
          'was the government announcing'
        ],
        answerIndex: 1,
        explanation: "Đảo ngữ cấu trúc 'Hardly + had + S + V3/ed + when + S + V2/ed' (Vừa mới... thì...)."
      }
    ]
  },
  {
    id: 'exam-ielts-reading-01',
    title: 'Bài Test Trình Độ IELTS Reading & Paraphrase 2026',
    slug: 'de-thi-thu-ielts-reading-2026',
    category: 'IELTS Reading Test',
    targetKeyword: 'IELTS',
    durationMinutes: 12,
    seoDescription:
      'Đánh giá nhanh năng lực IELTS Reading qua 8 câu hỏi phân cấp từ cơ bản đến Passage 3: Skimming, Scanning, Paraphrase và bẫy True/False/Not Given.',
    questions: [
      {
        id: 'rq1',
        question: '[Nền tảng] Trong câu "The library opens at 8 a.m. and closes at 9 p.m. on weekdays", thư viện mở cửa lúc mấy giờ vào các ngày trong tuần?',
        options: ['7:00 sáng', '8:00 sáng', '9:00 sáng', '9:00 tối'],
        answerIndex: 1,
        explanation: "Chi tiết trực tiếp 'opens at 8 a.m.' (mở cửa lúc 8 giờ sáng)."
      },
      {
        id: 'rq2',
        question: '[Nền tảng] Từ nào đồng nghĩa (Paraphrase) gần nhất với "very big" trong văn bản học thuật?',
        options: ['tiny', 'enormous', 'narrow', 'brief'],
        answerIndex: 1,
        explanation: "'enormous' mang nghĩa rất lớn, khổng lồ — từ đồng nghĩa trực tiếp của 'very big'."
      },
      {
        id: 'rq3',
        question: '[IELTS 4.0] Kỹ thuật đọc quét nhanh để tìm năm sinh, tên riêng hoặc con số cụ thể trong bài đọc gọi là gì?',
        options: ['Skimming', 'Scanning', 'Summarizing', 'Translating'],
        answerIndex: 1,
        explanation: 'Scanning là đọc quét tìm chi tiết cụ thể (tên riêng, số liệu, mốc năm); Skimming là đọc lướt lấy ý chính.'
      },
      {
        id: 'rq4',
        question: '[IELTS 4.0] Đoạn văn: "Cycling to work reduces traffic congestion and improves cardiovascular health." Câu nào ĐÚNG theo đoạn văn?',
        options: [
          'Đạp xe đi làm tốn nhiều chi phí bảo dưỡng',
          'Đạp xe đi làm giúp giảm ùn tắc và tốt cho sức khỏe tim mạch',
          'Chỉ người trẻ mới nên đạp xe đi làm',
          'Đạp xe không ảnh hưởng tới giao thông'
        ],
        answerIndex: 1,
        explanation: "Đoạn văn nêu rõ 2 lợi ích: 'reduces traffic congestion' (giảm ùn tắc) và 'improves cardiovascular health'."
      },
      {
        id: 'rq5',
        question: '[IELTS 4.0–6.5] Cụm "accelerated urban growth" là cách Paraphrase của câu nào sau đây?',
        options: [
          'Cities are expanding at a much faster pace',
          'Rural populations are steadily increasing',
          'Urban transport systems are outdated',
          'City housing prices have remained stable'
        ],
        answerIndex: 0,
        explanation: "'accelerated' = at a much faster pace; 'urban growth' = cities are expanding."
      },
      {
        id: 'rq6',
        question: '[IELTS 4.0–6.5] Trong dạng True / False / Not Given, khi nào thí sinh phải chọn NOT GIVEN?',
        options: [
          'Khi bài đọc nói hoàn toàn trái ngược với câu hỏi',
          'Khi câu hỏi dùng từ đồng nghĩa với bài đọc',
          'Khi bài đọc không chứa đủ thông tin để xác nhận câu hỏi đúng hay sai',
          'Khi câu hỏi có chứa con số phần trăm'
        ],
        answerIndex: 2,
        explanation: 'Chọn FALSE chỉ khi thông tin mâu thuẫn trực tiếp; chọn NOT GIVEN khi văn bản không đề cập hoặc không thể kiểm chứng.'
      },
      {
        id: 'rq7',
        question: '[IELTS 6.5–7.5] Văn bản: "While few historians dispute the economic impact of the railway, its cultural legacy remains a subject of intense debate." Nhận định: "Tất cả nhà sử học đều đồng thuận về di sản văn hóa của đường sắt." -> Đáp án:',
        options: ['TRUE', 'FALSE', 'NOT GIVEN', 'Không xác định được'],
        answerIndex: 1,
        explanation: "Văn bản nói di sản văn hóa 'remains a subject of intense debate' (vẫn gây tranh cãi gay gắt) -> trái ngược hoàn toàn -> FALSE."
      },
      {
        id: 'rq8',
        question: '[IELTS 7.5+] Văn bản: "The study’s sample size was restricted to coastal towns, casting doubt on whether the findings can be extrapolated to inland regions." Từ "extrapolated" gần nghĩa nhất với:',
        options: ['discarded', 'generalized', 'contradicted', 'concealed'],
        answerIndex: 1,
        explanation: "'extrapolate findings to...' nghĩa là suy rộng / khái quát hóa kết quả nghiên cứu sang khu vực khác (= generalized)."
      }
    ]
  },
  {
    id: 'exam-ielts-grammar-01',
    title: 'Bài Test Trình Độ IELTS Grammar & Academic Vocabulary 2026',
    slug: 'de-thi-thu-ielts-grammar-vocab-2026',
    category: 'IELTS Grammar & Vocab Test',
    targetKeyword: 'IELTS',
    durationMinutes: 12,
    seoDescription:
      'Kiểm tra nhanh nền tảng Ngữ pháp & Từ vựng học thuật IELTS từ mức Mất gốc đến Band 8.0+ (thì, mệnh đề quan hệ, câu điều kiện, Collocations C1–C2).',
    questions: [
      {
        id: 'gq1',
        question: '[Nền tảng] There ____ many useful books in our school library.',
        options: ['is', 'are', 'am', 'be'],
        answerIndex: 1,
        explanation: "'many useful books' là danh từ đếm được số nhiều nên đi với 'There are'."
      },
      {
        id: 'gq2',
        question: '[Nền tảng] My brother is interested ____ learning English for his future career.',
        options: ['on', 'at', 'in', 'with'],
        answerIndex: 2,
        explanation: "Cấu trúc cố định: 'be interested in + N / V-ing' (hứng thú với việc gì)."
      },
      {
        id: 'gq3',
        question: '[IELTS 4.0] This is the university ____ I studied for four years.',
        options: ['which', 'where', 'who', 'whose'],
        answerIndex: 1,
        explanation: "'where' (= in which) thay cho trạng từ chỉ nơi chốn phía sau ('studied in this university')."
      },
      {
        id: 'gq4',
        question: '[IELTS 4.0] Students should spend less time on social media ____ they can focus better on exams.',
        options: ['so that', 'because of', 'despite', 'unless'],
        answerIndex: 0,
        explanation: "'so that + mệnh đề' diễn tả mục đích (để mà họ có thể tập trung tốt hơn)."
      },
      {
        id: 'gq5',
        question: '[IELTS 4.0–6.5] Between 2015 and 2025, the percentage of online learners ____ dramatically.',
        options: ['fluctuate', 'fluctuated', 'fluctuating', 'has been fluctuate'],
        answerIndex: 1,
        explanation: "Mốc thời gian quá khứ xác định 'Between 2015 and 2025' chia thì Quá khứ đơn -> 'fluctuated'."
      },
      {
        id: 'gq6',
        question: '[IELTS 4.0–6.5] Had she reviewed the essay outline carefully, she ____ a higher Writing band.',
        options: ['will achieve', 'would achieve', 'would have achieved', 'achieved'],
        answerIndex: 2,
        explanation: 'Đảo ngữ câu điều kiện loại 3 (giả thiết trái quá khứ): Had + S + V3/ed, S + would have + V3/ed.'
      },
      {
        id: 'gq7',
        question: '[IELTS 6.5–7.5] Chọn cụm Collocation học thuật tự nhiên nhất: "Governments must ____ effective measures to curb air pollution."',
        options: ['do', 'make', 'implement', 'say'],
        answerIndex: 2,
        explanation: "Collocation chuẩn Writing Task 2 Band 7.0+: 'implement / adopt effective measures' (triển khai các biện pháp hiệu quả)."
      },
      {
        id: 'gq8',
        question: '[IELTS 7.5+] ____ the mounting evidence of climate risks, several industries remain reluctant to transition away from fossil fuels.',
        options: ['Notwithstanding', 'Albeit', 'Provided that', 'Inasmuch as'],
        answerIndex: 0,
        explanation: "'Notwithstanding + Noun phrase' (= In spite of / Despite) mang sắc thái học thuật C1–C2 rất được đánh giá cao ở Band 8.0."
      }
    ]
  }
];

module.exports = {
  IELTS_PLACEMENT_EXAMS
};

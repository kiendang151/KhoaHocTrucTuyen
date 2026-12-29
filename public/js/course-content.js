/**
 * public/js/course-content.js
 * Kho nội dung học thuật chuẩn thương mại (Metadata, Slide bài giảng, Từ vựng IPA,
 * Bài tập thực hành Quiz & Hỏi đáp giảng viên) cho 5 lộ trình IELTS của EduPrep VN.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EDUPREP_CONTENT = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, () => {
  const COURSE_META = {
    c1: {
      bandTag: '0 → 3.0',
      levelBadge: 'Khởi đầu từ số 0',
      badge: 'Phổ biến cho người mới',
      gradient: 'linear-gradient(135deg, #063970 0%, #0d6efd 55%, #38bdf8 100%)',
      rating: 4.9,
      reviewsCount: 864,
      studentsCount: 4120,
      totalHours: '16 giờ 20 phút',
      commitment: 'Cam kết lấy lại gốc phát âm & ngữ pháp sau 6 tuần',
      instructorBio: {
        name: 'Cô Thảo Vy',
        credentials: 'IELTS 8.5 Overall • Chứng chỉ TESOL Úc',
        experience: '7 năm chuyên đào tạo học viên mất gốc tiếng Anh từ con số 0.',
        initials: 'TV'
      },
      outcomes: [
        'Phát âm chuẩn toàn bộ 44 âm IPA, trọng âm từ và ngữ điệu câu tự nhiên',
        'Làm chủ 6 thì tiếng Anh cốt lõi và viết câu đơn/câu ghép không sai ngữ pháp cơ bản',
        'Nắm chắc 1.200 từ vựng thông dụng nhất theo 12 chủ đề đời sống – học thuật',
        'Tự tin nghe hiểu hội thoại ngắn và trả lời trôi chảy các câu hỏi giao tiếp hằng ngày'
      ],
      reviews: [
        {
          author: 'Nguyễn Minh Khôi',
          result: 'Từ mất gốc → Đạt nền tảng 3.5',
          rating: 5,
          comment: 'Cô Thảo Vy dạy bảng IPA cực dễ hiểu, bài nào cũng có flashcard phát âm và quiz chấm ngay nên mình nhớ bài rất nhanh.'
        },
        {
          author: 'Phạm Lan Phương',
          result: 'Sinh viên năm 2 ĐH Kinh tế',
          rating: 5,
          comment: 'Lộ trình đi từ câu đơn cơ bản lên đoạn ngắn rất chắc, slide tóm tắt PDF tải về in ra ôn cực tiện.'
        }
      ]
    },
    c2: {
      bandTag: 'IELTS 4.0',
      levelBadge: 'Khởi động 4 kỹ năng',
      badge: 'Lộ trình chuẩn nền tảng',
      gradient: 'linear-gradient(135deg, #0f4c81 0%, #0284c7 58%, #14b8a6 100%)',
      rating: 4.8,
      reviewsCount: 742,
      studentsCount: 3580,
      totalHours: '18 giờ 45 phút',
      commitment: 'Cam kết làm chủ cấu trúc đề thi IELTS 4.0+',
      instructorBio: {
        name: 'Cô Lan Anh',
        credentials: 'IELTS 8.5 Overall (Reading & Listening 9.0)',
        experience: '8 năm giảng dạy IELTS Foundation cho học sinh THPT & sinh viên đại học.',
        initials: 'LA'
      },
      outcomes: [
        'Hiểu rõ cấu trúc, thang điểm và chiến lược phân bổ thời gian cả 4 kỹ năng IELTS',
        'Nghe điền từ chính xác Listening Section 1–2 (tên riêng, số liệu, ngày tháng, bản đồ cơ bản)',
        'Đọc hiểu nhanh Reading Passage 1 và viết hoàn chỉnh câu mô tả xu hướng Writing Task 1',
        'Phát triển câu trả lời 2–3 câu mạch lạc cho 20 chủ đề quen thuộc Speaking Part 1'
      ],
      reviews: [
        {
          author: 'Trần Quốc Bảo',
          result: 'Đạt 4.5 IELTS sau 2 tháng',
          rating: 5,
          comment: 'Phần luyện Listening điền từ và Speaking Part 1 bám rất sát đề thi thật, học xong mình tự tin bước lên khóa 4.0 – 6.5.'
        },
        {
          author: 'Đỗ Thu Hà',
          result: 'Học sinh lớp 11',
          rating: 5,
          comment: 'Rất thích tính năng ghi chú theo mốc thời gian video, đoạn nào cần nghe lại chỉ cần bấm vào ghi chú là nhảy tới ngay.'
        }
      ]
    },
    c3: {
      bandTag: '4.0 → 6.5',
      levelBadge: 'Tăng tốc toàn diện',
      badge: '★ Bán chạy nhất',
      gradient: 'linear-gradient(135deg, #04285a 0%, #1d4ed8 52%, #f97316 100%)',
      rating: 4.9,
      reviewsCount: 1620,
      studentsCount: 6890,
      totalHours: '28 giờ 15 phút',
      commitment: 'Cam kết đầu ra IELTS 6.5+ đạt chuẩn xét tuyển & tốt nghiệp ĐH',
      instructorBio: {
        name: 'ThS. Minh Tâm',
        credentials: 'Thạc sĩ Ngôn ngữ Anh • IELTS 8.5 Overall',
        experience: '10 năm luyện thi IELTS mục tiêu 6.5+, đào tạo hơn 5.000 học viên đạt mục tiêu.',
        initials: 'MT'
      },
      outcomes: [
        'Thành thạo kỹ thuật Skimming, Scanning và giải quyết triệt để dạng Matching Headings',
        'Chinh phục Listening Section 2–3 (Multiple Choice & Map Labelling) đạt 26–30/40 câu đúng',
        'Nắm trọn công thức viết 6 dạng biểu đồ Writing Task 1 và bố cục chuẩn 6.5 cho Writing Task 2',
        'Triển khai bài nói Speaking Part 2 đủ 2 phút trôi chảy không bị bí ý bằng kỹ thuật PPF'
      ],
      reviews: [
        {
          author: 'Lê Hoàng Nam',
          result: 'Đạt 6.5 Overall (R: 7.0, L: 7.0)',
          rating: 5,
          comment: 'Công thức 6 dạng biểu đồ Task 1 và dàn ý Task 2 của thầy Minh Tâm cực kỳ thực chiến. Mình tăng từ 4.5 lên 6.5 trong 3 tháng!'
        },
        {
          author: 'Vũ Ngọc Ánh',
          result: 'Miễn thi Ngoại ngữ THPT & xét tuyển ĐH',
          rating: 5,
          comment: 'Bài giảng chia chương rất rõ ràng, có bài tập trắc nghiệm sau mỗi video giúp mình kiểm tra lại ngay lỗi sai.'
        }
      ]
    },
    c4: {
      bandTag: '6.5 → 7.5',
      levelBadge: 'Chuyên sâu & Giải đề',
      badge: 'Chuyên sâu Band cao',
      gradient: 'linear-gradient(135deg, #1e1b4b 0%, #4338ca 55%, #0ea5e9 100%)',
      rating: 4.9,
      reviewsCount: 938,
      studentsCount: 3240,
      totalHours: '32 giờ 00 phút',
      commitment: 'Cam kết nâng Band vững chắc lên 7.0 – 7.5 Overall',
      instructorBio: {
        name: 'ThS. Hoàng Minh',
        credentials: 'IELTS 8.5 Overall (Writing 8.0, Speaking 8.5)',
        experience: '9 năm giảng dạy IELTS chuyên sâu, tác giả bộ tài liệu giải đề Cambridge 15–19.',
        initials: 'HM'
      },
      outcomes: [
        'Phân biệt sắc bén True / False / Not Given và Summary Completion ở Passage 2–3',
        'Ghi chép bài giảng học thuật Listening Section 4 tốc độ cao, nhận diện từ đồng nghĩa bẫy',
        'Nâng cấp lập luận, tính mạch lạc (Coherence) và từ vựng học thuật (Lexical Resource) lên Band 7.5',
        'Phản xạ tư duy phản biện sắc bén cho câu hỏi trừu tượng trong Speaking Part 3'
      ],
      reviews: [
        {
          author: 'Nguyễn Gia Huy',
          result: 'Đạt 7.5 Overall (Writing 7.0)',
          rating: 5,
          comment: 'Phần phân tích bẫy True/False/Not Given và nâng cấp đoạn văn Writing Task 2 rất đáng tiền, học xong thấy tư duy viết khác hẳn.'
        },
        {
          author: 'Bùi Thanh Trúc',
          result: 'Săn học bổng Du học Châu Âu',
          rating: 5,
          comment: 'Kho từ vựng học thuật kèm ví dụ chuẩn Band 7.5 giúp mình nâng điểm Writing từ 6.0 lên 7.5 rõ rệt.'
        }
      ]
    },
    c5: {
      bandTag: '7.5 → 8.5+',
      levelBadge: 'Mastery & Thực chiến',
      badge: 'Đỉnh cao học thuật C1–C2',
      gradient: 'linear-gradient(135deg, #311042 0%, #7c2d12 52%, #ea580c 100%)',
      rating: 5.0,
      reviewsCount: 512,
      studentsCount: 1640,
      totalHours: '34 giờ 30 phút',
      commitment: 'Cam kết hoàn thiện phong cách học thuật chuẩn Band 8.0+',
      instructorBio: {
        name: 'Mr. Daniel Nguyen',
        credentials: 'IELTS 9.0 Overall • Thạc sĩ Giáo dục ĐH Melbourne',
        experience: '11 năm đào tạo IELTS Mastery, cố vấn học thuật cho các ứng viên học bổng Chevening & Fulbright.',
        initials: 'DN'
      },
      outcomes: [
        'Đọc phân tích lập luận ngầm, thái độ tác giả (Writer’s Views) ở Passage 3 đạt 36–40/40',
        'Sử dụng tự nhiên Collocations, Idiomatic Language và ngữ điệu nhấn trọng âm Band 8.0+',
        'Viết bài luận Writing Task 2 sắc sảo với cấu trúc đảo ngữ, mệnh đề phân từ và lập luận đa chiều',
        'Thực chiến phòng thi mô phỏng 4 kỹ năng & phân tích chi tiết các lỗi nhỏ làm mất điểm Band 8.0'
      ],
      reviews: [
        {
          author: 'Trịnh Khánh Linh',
          result: 'Đạt 8.5 Overall (R: 9.0, S: 8.5)',
          rating: 5,
          comment: 'Thầy Daniel sửa từng sắc thái từ vựng C1–C2 rất tinh tế. Đây là khóa học bài bản nhất mình từng học online.'
        },
        {
          author: 'Hoàng Đức Anh',
          result: 'Đạt 8.0 Overall lần thi đầu',
          rating: 5,
          comment: 'Các slide phân tích bài mẫu Band 8.5 và quiz kiểm tra sắc thái collocation giúp mình khắc phục hoàn toàn lỗi diễn đạt gượng.'
        }
      ]
    }
  };

  // Bộ nội dung bài học theo từng khóa (c1..c5) và từng bài (l1..l5)
  const LESSON_BANK = {
    'c1:l1': {
      summary: 'Làm chủ hệ thống 44 âm IPA chuẩn Anh – Anh & Anh – Mỹ, phân biệt các cặp nguyên âm ngắn/dài dễ nhầm và quy tắc nối âm cơ bản khi nói tự nhiên.',
      chapters: [
        {
          timeSec: 0,
          title: '1. Tổng quan bảng phiên âm quốc tế 44 âm IPA',
          bullets: [
            '20 nguyên âm (12 nguyên âm đơn + 8 nguyên âm đôi) quyết định độ tròn và rõ của từ',
            '24 phụ âm chia theo cặp vô thanh (/p/, /t/, /k/, /f/) và hữu thanh (/b/, /d/, /g/, /v/)',
            'Vì sao đọc đúng IPA giúp cải thiện đồng thời cả Listening và Speaking?'
          ],
          exampleEn: 'ship /ʃɪp/ (con tàu) ≠ sheep /ʃiːp/ (con cừu)',
          exampleVi: 'Chỉ khác độ dài nguyên âm /ɪ/ và /iː/ nhưng nghĩa câu thay đổi hoàn toàn.',
          tip: 'Mẹo thực hành: Đọc to trước gương, kéo dài miệng khi phát âm /iː/ và thả lỏng nhanh với /ɪ/.',
          narration: 'Welcome to lesson one. Let us master the 44 sounds of the International Phonetic Alphabet. Notice the contrast between ship and sheep.'
        },
        {
          timeSec: 18,
          title: '2. Các cặp phụ âm người Việt hay phát âm sai nhất',
          bullets: [
            'Cặp âm /θ/ (think) và /ð/ (this): đặt đầu lưỡi nhẹ giữa hai hàm răng',
            'Âm cuối (Ending sounds) /s/, /t/, /d/, /k/: không được nuốt âm cuối trong IELTS',
            'Phân biệt rõ /s/ và /ʃ/ (see vs. she)'
          ],
          exampleEn: 'I think this method works really well.',
          exampleVi: 'Tôi nghĩ phương pháp này hiệu quả rất tốt. (Chú ý âm /θ/, /ð/ và âm cuối /s/).',
          tip: 'Ghi âm 30 giây bằng điện thoại và so sánh lại với loa phát âm trong mục Từ vựng bên dưới.',
          narration: 'Pay close attention to ending sounds and dental fricatives. Repeat after me: I think this method works really well.'
        },
        {
          timeSec: 36,
          title: '3. Quy tắc trọng âm từ & nối âm cơ bản (Linking)',
          bullets: [
            'Danh từ & tính từ 2 âm tiết thường nhấn âm 1 (TA-ble, HAP-py)',
            'Động từ 2 âm tiết thường nhấn âm 2 (re-LAX, de-CIDE)',
            'Nối phụ âm cuối với nguyên âm đầu từ kế tiếp: check_it_out, an_apple'
          ],
          exampleEn: 'Check it out! It is an interesting idea.',
          exampleVi: 'Xem thử đi! Đó là một ý tưởng thú vị. (Nối: check-it-out, an-interesting).',
          tip: 'Trọng âm đúng giúp giám khảo hiểu bạn ngay cả khi tốc độ nói nhanh.',
          narration: 'Stress the right syllable and link consonants to vowels naturally: Check it out. It is an interesting idea.'
        },
        {
          timeSec: 54,
          title: '4. Tổng kết & Checklist luyện tập 15 phút mỗi ngày',
          bullets: [
            'Hoàn thành 5 Flashcard từ vựng có loa phát âm chuẩn ở tab Tài liệu',
            'Làm 3 câu Quiz kiểm tra nhận diện phiên âm ở tab Bài tập thực hành',
            'Bấm "Đánh dấu hoàn thành" sau khi đạt ít nhất 2/3 câu Quiz'
          ],
          exampleEn: 'Practice makes permanent — Consistency beats intensity.',
          exampleVi: 'Luyện tập đúng tạo thói quen chuẩn — Đều đặn quan trọng hơn học dồn.',
          tip: 'Chuyển ngay sang tab Tài liệu & Từ vựng để tải Slide PDF và luyện đọc từng từ.',
          narration: 'Great job! Now review the flashcards, take the practice quiz, and mark this lesson as completed.'
        }
      ],
      vocabulary: [
        { word: 'pronunciation', pos: 'n', ipa: '/prəˌnʌn.siˈeɪ.ʃən/', meaning: 'cách phát âm', example: 'Clear pronunciation builds confidence in IELTS Speaking.' },
        { word: 'syllable', pos: 'n', ipa: '/ˈsɪl.ə.bəl/', meaning: 'âm tiết', example: 'The word "banana" has three syllables.' },
        { word: 'intonation', pos: 'n', ipa: '/ˌɪn.təˈneɪ.ʃən/', meaning: 'ngữ điệu lên xuống', example: 'Natural intonation makes your answers sound engaging.' },
        { word: 'consonant', pos: 'n', ipa: '/ˈkɒn.sə.nənt/', meaning: 'phụ âm', example: 'Never drop the final consonant in English words.' },
        { word: 'fluent', pos: 'adj', ipa: '/ˈfluː.ənt/', meaning: 'trôi chảy, lưu loát', example: 'Daily shadowing helps you become more fluent.' }
      ],
      quiz: [
        {
          q: 'Cặp từ nào sau đây chứa nguyên âm dài /iː/ và nguyên âm ngắn /ɪ/?',
          options: ['cat / cut', 'sheep / ship', 'book / boot', 'pen / pan'],
          answer: 1,
          explain: '"sheep" phát âm là /ʃiːp/ (nguyên âm dài) còn "ship" phát âm là /ʃɪp/ (nguyên âm ngắn).'
        },
        {
          q: 'Động từ 2 âm tiết "decide" có trọng âm rơi vào âm tiết nào?',
          options: ['Âm tiết thứ 1 (DE-cide)', 'Âm tiết thứ 2 (de-CIDE)', 'Nhấn đều cả 2 âm tiết', 'Không có trọng âm'],
          answer: 1,
          explain: 'Động từ 2 âm tiết trong tiếng Anh đa phần nhấn vào âm tiết thứ 2: /dɪˈsaɪd/.'
        },
        {
          q: 'Khi phát âm cặp âm /θ/ (think) và /ð/ (this), vị trí lưỡi chuẩn là:',
          options: ['Cuộn lưỡi sát vòm miệng', 'Đặt đầu lưỡi nhẹ giữa hai hàm răng', 'Khép chặt hai môi', 'Ép lưỡi xuống hàm dưới'],
          answer: 1,
          explain: 'Âm /θ/ (vô thanh) và /ð/ (hữu thanh) là âm răng (dental), cần đặt đầu lưỡi nhẹ giữa hai hàm răng và đẩy hơi.'
        }
      ],
      qa: [
        {
          user: 'Nguyễn Minh Khôi',
          time: '2 ngày trước',
          question: 'Cô ơi, em hay bị quên âm cuối /s/ và /t/ khi nói nhanh thì luyện cách nào nhanh sửa nhất ạ?',
          answer: 'Cô Thảo Vy: Em hãy tập đọc chậm tốc độ 0.75x theo phương pháp Shadowing, gạch chân toàn bộ âm cuối trong 1 đoạn văn ngắn 5 dòng và cố tình bật rõ âm cuối trong 7 ngày đầu. Sau 1 tuần cơ miệng sẽ tự hình thành phản xạ!'
        },
        {
          user: 'Trần Gia Bảo',
          time: '5 ngày trước',
          question: 'Học IELTS nên chọn giọng Anh – Anh hay Anh – Mỹ ạ?',
          answer: 'Cô Thảo Vy: IELTS chấp nhận mọi giọng tiếng Anh chuẩn (Anh, Mỹ, Úc...). Quan trọng nhất là phát âm rõ ràng, đúng trọng âm và nhất quán, không cần ép phải theo riêng 1 giọng nào.'
        }
      ]
    },
    'c3:l1': {
      summary: 'Thành thạo 2 kỹ thuật đọc tốc độ Skimming (đọc lướt lấy ý chính) & Scanning (đọc quét tìm từ khóa), kết hợp quy trình 4 bước xử lý dạng bài khó Matching Headings.',
      chapters: [
        {
          timeSec: 0,
          title: '1. Phân biệt Skimming và Scanning trong IELTS Reading',
          bullets: [
            'Skimming: Đọc tiêu đề, câu chủ đề (Topic Sentence) và câu kết để nắm ý chính đoạn văn trong 30 giây',
            'Scanning: Đọc quét cực nhanh để định vị tên riêng, năm tháng, số liệu và thuật ngữ chuyên ngành',
            'Sai lầm phổ biến: Dịch từng từ từ đầu đến cuối dẫn đến hết giờ ở Passage 3'
          ],
          exampleEn: 'Skim for the MAIN IDEA — Scan for SPECIFIC DETAILS.',
          exampleVi: 'Đọc lướt để lấy ý chính cả đoạn — Đọc quét để tìm chi tiết cụ thể.',
          tip: 'Mỗi đoạn văn Reading thường có ý chính nằm ở 2 câu đầu hoặc câu chuyển ý sau "However / Yet".',
          narration: 'In IELTS Reading, time management is crucial. Skim paragraphs for main ideas and scan specifically for names, dates, and numbers.'
        },
        {
          timeSec: 18,
          title: '2. Quy trình 4 bước xử lý dạng Matching Headings ăn điểm tối đa',
          bullets: [
            'Bước 1: Đọc danh sách Headings trước, gạch chân từ khóa phân biệt giữa các tiêu đề',
            'Bước 2: Đọc đoạn văn ngắn nhất trước để loại trừ dần phương án gây nhiễu',
            'Bước 3: Tìm câu mang ý bao quát toàn đoạn (tránh bẫy chi tiết phụ xuất hiện 1 lần)',
            'Bước 4: Đối chiếu Paraphrase (từ đồng nghĩa) giữa đoạn văn và Heading'
          ],
          exampleEn: 'Paragraph: "Urban areas expanded rapidly..." ↔ Heading: "Accelerated city growth"',
          exampleVi: 'Đề thi hiếm khi lặp lại nguyên từ gốc mà luôn diễn đạt bằng từ đồng nghĩa (Paraphrase).',
          tip: 'Nếu phân vân giữa 2 Heading cho 1 đoạn, hãy ghi tạm cả 2 bên lề và chốt sau khi làm xong các đoạn khác.',
          narration: 'For Matching Headings, always look for synonyms and overall ideas rather than matching isolated words.'
        },
        {
          timeSec: 36,
          title: '3. Nhận diện 3 cái bẫy Paraphrase & Distractor kinh điển',
          bullets: [
            'Bẫy 1 — Trùng từ vựng y hệt (Word Matching Trap): thường là đáp án sai!',
            'Bẫy 2 — Quá hẹp (Too Specific): chỉ nhắc đến một ví dụ nhỏ trong đoạn',
            'Bẫy 3 — Đảo ngược quan điểm sau từ nối: "Although many believe X, evidence proves Y"'
          ],
          exampleEn: 'Although solar panels seemed costly initially, long-term savings are substantial.',
          exampleVi: 'Ý chính nằm ở vế sau (tiết kiệm dài hạn đáng kể), không phải vế nhượng bộ phía trước.',
          tip: 'Khoanh tròn ngay các từ chuyển hướng lập luận: However, Nevertheless, In contrast, Yet.',
          narration: 'Watch out for contrast markers like however and although. The writer main point usually follows the contrast.'
        },
        {
          timeSec: 54,
          title: '4. Chiến lược phân bổ 60 phút cho 3 Passages chuẩn Band 6.5+',
          bullets: [
            'Passage 1: 15 phút (dễ nhất — mục tiêu 11–13/13 câu đúng)',
            'Passage 2: 20 phút (mục tiêu 9–11/13 câu đúng)',
            'Passage 3: 25 phút (khó nhất — ưu tiên làm câu có vị trí rõ trước)'
          ],
          exampleEn: 'Target Band 6.5 Academic Reading = 27–29 / 40 correct answers.',
          exampleVi: 'Để đạt Band 6.5 Reading, bạn cần tối thiểu 27 câu đúng trên tổng 40 câu.',
          tip: 'Làm ngay 3 câu Quiz thực chiến ở tab Bài tập thực hành và lưu bộ từ Paraphrase vào sổ tay.',
          narration: 'Allocate 15 minutes for passage one, 20 for passage two, and 25 for passage three. Complete the quiz below to test your skills.'
        }
      ],
      vocabulary: [
        { word: 'paraphrase', pos: 'v/n', ipa: '/ˈpær.ə.freɪz/', meaning: 'diễn đạt lại bằng từ đồng nghĩa', example: 'IELTS Reading relies heavily on your ability to recognize paraphrases.' },
        { word: 'substantial', pos: 'adj', ipa: '/səbˈstæn.ʃəl/', meaning: 'đáng kể, lớn lao', example: 'There has been a substantial rise in urban populations.' },
        { word: 'distractor', pos: 'n', ipa: '/dɪˈstræk.tər/', meaning: 'thông tin gây nhiễu trong đề thi', example: 'Always eliminate distractors that only mention minor details.' },
        { word: 'infer', pos: 'v', ipa: '/ɪnˈfɜːr/', meaning: 'suy luận từ ngữ cảnh', example: 'Readers can infer the author’s attitude from the final paragraph.' },
        { word: 'accelerated', pos: 'adj', ipa: '/əkˈsel.ə.reɪ.tɪd/', meaning: 'được đẩy nhanh, tăng tốc', example: 'Accelerated technological change reshaped modern education.' }
      ],
      quiz: [
        {
          q: 'Mục tiêu chính của kỹ thuật Skimming trong IELTS Reading là gì?',
          options: [
            'Dịch chính xác từng từ vựng học thuật',
            'Đọc lướt nhanh để nắm ý chính tổng quát của đoạn văn',
            'Chỉ tìm các con số và tên riêng',
            'Đọc câu hỏi sau khi đã đọc xong toàn bộ bài 2 lần'
          ],
          answer: 1,
          explain: 'Skimming là đọc lướt (tiêu đề, câu đầu, câu cuối) để nắm mạch ý chính, còn Scanning mới là tìm số liệu/tên riêng.'
        },
        {
          q: 'Trong dạng Matching Headings, dấu hiệu nào thường là cái bẫy (Distractor)?',
          options: [
            'Heading diễn đạt ý bao quát bằng từ đồng nghĩa',
            'Heading lặp lại y hệt một từ khóa xuất hiện trong ví dụ phụ của đoạn',
            'Heading tóm gọn quan điểm tác giả ở câu chủ đề',
            'Heading phản ánh sự tương phản sau từ "However"'
          ],
          answer: 1,
          explain: 'Đáp án bẫy thường sao chép nguyên xi từ khóa nằm trong một chi tiết/ví dụ nhỏ để đánh lừa thí sinh không đọc hiểu ý tổng thể.'
        },
        {
          q: 'Trong câu "Although early trials failed, the redesigned battery achieved remarkable efficiency", ý chính nằm ở đâu?',
          options: [
            'Các thử nghiệm ban đầu thất bại',
            'Pin được thiết kế lại đạt hiệu suất vượt trội',
            'Chi phí sản xuất pin rất cao',
            'Không có thông tin về hiệu suất'
          ],
          answer: 1,
          explain: 'Mệnh đề sau "Although" chỉ là mệnh đề nhượng bộ; trọng tâm tác giả muốn nhấn mạnh nằm ở mệnh đề chính phía sau.'
        }
      ],
      qa: [
        {
          user: 'Lê Hoàng Nam',
          time: '1 ngày trước',
          question: 'Thầy ơi, em nên làm Matching Headings trước hay làm các câu hỏi chi tiết (Fill in the blank) trước trong cùng 1 Passage ạ?',
          answer: 'ThS. Minh Tâm: Nên làm Matching Headings TRƯỚC hoặc song song khi đọc lần đầu! Vì khi đọc lướt để ghép tiêu đề, em sẽ vẽ được "bản đồ" toàn bài, lát sau làm các câu hỏi chi tiết sẽ biết ngay thông tin nằm ở đoạn nào.'
        },
        {
          user: 'Phạm Quỳnh Chi',
          time: '4 ngày trước',
          question: 'Gặp từ mới học thuật không biết nghĩa trong câu chủ đề thì xử lý thế nào ạ?',
          answer: 'ThS. Minh Tâm: Đừng dừng lại quá 5 giây! Hãy đọc câu ngay sau đó (thường là câu giải thích hoặc ví dụ minh họa cho câu chủ đề) và dựa vào sắc thái tích cực/tiêu cực của từ nối để đoán hướng nghĩa.'
        }
      ]
    }
  };

  // Tự động tạo nội dung học thuật đầy đủ & chuyên sâu cho mọi bài học chưa khai báo riêng trong LESSON_BANK
  function buildFallbackLessonContent(course, lesson, lessonIdx) {
    const courseTitle = course ? course.title : 'Khóa học IELTS';
    const lessonTitle = lesson ? lesson.title : `Bài ${lessonIdx + 1}`;
    const instructor = course ? course.instructor : 'Giảng viên EduPrep VN';
    const bandTag = (COURSE_META[course && course.id] && COURSE_META[course.id].bandTag) || 'IELTS';

    const topicLower = lessonTitle.toLowerCase();
    let skillFocus = '4 kỹ năng IELTS';
    let vocabSet = [
      { word: 'coherent', pos: 'adj', ipa: '/kəʊˈhɪə.rənt/', meaning: 'mạch lạc, logic chặt chẽ', example: 'Organize your paragraphs into a coherent structure.' },
      { word: 'proficiency', pos: 'n', ipa: '/prəˈfɪʃ.ən.si/', meaning: 'sự thành thạo, trình độ cao', example: 'Consistent practice elevates your English proficiency.' },
      { word: 'criteria', pos: 'n', ipa: '/kraɪˈtɪə.ri.ə/', meaning: 'các tiêu chí chấm điểm', example: 'Examiners evaluate candidates against four official criteria.' },
      { word: 'strategy', pos: 'n', ipa: '/ˈstræt.ə.dʒi/', meaning: 'chiến lược làm bài', example: 'Having a clear time strategy prevents panic in the test room.' },
      { word: 'accuracy', pos: 'n', ipa: '/ˈæk.jə.rə.si/', meaning: 'độ chính xác', example: 'Grammatical accuracy is essential for Band 7.0 and above.' }
    ];

    if (topicLower.includes('writing') || topicLower.includes('biểu đồ') || topicLower.includes('viết')) {
      skillFocus = 'IELTS Writing';
      vocabSet = [
        { word: 'fluctuate', pos: 'v', ipa: '/ˈflʌk.tʃu.eɪt/', meaning: 'dao động lên xuống', example: 'Oil prices fluctuated sharply between 2015 and 2020.' },
        { word: 'dramatically', pos: 'adv', ipa: '/drəˈmæt.ɪ.kəl.i/', meaning: 'đáng kể, mạnh mẽ', example: 'Renewable energy usage increased dramatically over the decade.' },
        { word: 'counterargument', pos: 'n', ipa: '/ˌkaʊn.tərˈɑːɡ.jə.mənt/', meaning: 'luận điểm phản biện', example: 'Addressing a counterargument strengthens your Writing Task 2 essay.' },
        { word: 'cohesion', pos: 'n', ipa: '/kəʊˈhiː.ʒən/', meaning: 'tính liên kết câu/đoạn', example: 'Use referencing words to improve cohesion without overusing linkers.' },
        { word: 'allocate', pos: 'v', ipa: '/ˈæl.ə.keɪt/', meaning: 'phân bổ (ngân sách/thời gian)', example: 'Governments should allocate more funding to public healthcare.' }
      ];
    } else if (topicLower.includes('speaking') || topicLower.includes('nói') || topicLower.includes('phát âm')) {
      skillFocus = 'IELTS Speaking';
      vocabSet = [
        { word: 'articulate', pos: 'adj/v', ipa: '/ɑːˈtɪk.jə.lət/', meaning: 'diễn đạt rõ ràng, sắc bén', example: 'She can articulate complex opinions effortlessly.' },
        { word: 'spontaneous', pos: 'adj', ipa: '/spɒnˈteɪ.ni.əs/', meaning: 'tự nhiên, ứng biến tức thì', example: 'Examiners reward spontaneous answers over memorized scripts.' },
        { word: 'elaborate', pos: 'v', ipa: '/ɪˈlæb.ə.reɪt/', meaning: 'mở rộng, giải thích sâu hơn', example: 'Always elaborate on your main point with a concrete example.' },
        { word: 'perspective', pos: 'n', ipa: '/pəˈspek.tɪv/', meaning: 'góc nhìn, quan điểm', example: 'From an educational perspective, teamwork builds vital soft skills.' },
        { word: 'collocation', pos: 'n', ipa: '/ˌkɒl.əˈkeɪ.ʃən/', meaning: 'cụm từ kết hợp tự nhiên', example: 'Using natural collocations boosts your Lexical Resource score.' }
      ];
    } else if (topicLower.includes('listening') || topicLower.includes('nghe')) {
      skillFocus = 'IELTS Listening';
      vocabSet = [
        { word: 'signposting', pos: 'n', ipa: '/ˈsaɪn.pəʊst.ɪŋ/', meaning: 'từ dẫn hướng cấu trúc bài nói', example: 'Listen for signposting phrases like "Moving on to the next point".' },
        { word: 'amendment', pos: 'n', ipa: '/əˈmend.mənt/', meaning: 'sự sửa đổi, điều chỉnh', example: 'Speakers often make a quick amendment to dates or prices.' },
        { word: 'adjacent', pos: 'adj', ipa: '/əˈdʒeɪ.sənt/', meaning: 'nằm kế bên, sát cạnh', example: 'The library is located adjacent to the main lecture hall.' },
        { word: 'comprehension', pos: 'n', ipa: '/ˌkɒm.prɪˈhen.ʃən/', meaning: 'khả năng nghe/đọc hiểu', example: 'Active prediction dramatically improves listening comprehension.' },
        { word: 'synopsis', pos: 'n', ipa: '/sɪˈnɒp.sɪs/', meaning: 'bản tóm tắt nội dung', example: 'The professor began with a brief synopsis of the research.' }
      ];
    } else if (topicLower.includes('reading') || topicLower.includes('đọc') || topicLower.includes('true/false')) {
      skillFocus = 'IELTS Reading';
      vocabSet = [
        { word: 'contradict', pos: 'v', ipa: '/ˌkɒn.trəˈdɪkt/', meaning: 'mâu thuẫn, trái ngược', example: 'Mark FALSE only when the passage directly contradicts the statement.' },
        { word: 'unverified', pos: 'adj', ipa: '/ʌnˈver.ɪ.faɪd/', meaning: 'không có thông tin kiểm chứng', example: 'Choose NOT GIVEN when a claim remains unverified in the text.' },
        { word: 'predominantly', pos: 'adv', ipa: '/prɪˈdɒm.ɪ.nənt.li/', meaning: 'chủ yếu, phần lớn', example: 'The region relied predominantly on maritime trade.' },
        { word: 'hypothesis', pos: 'n', ipa: '/haɪˈpɒθ.ə.sɪs/', meaning: 'giả thuyết khoa học', example: 'Subsequent experiments disproved the initial hypothesis.' },
        { word: 'implication', pos: 'n', ipa: '/ˌɪm.plɪˈkeɪ.ʃən/', meaning: 'hàm ý, hệ quả ngầm', example: 'Analyze the broader implication of the researcher’s findings.' }
      ];
    }

    return {
      summary: `Bài học trọng tâm thuộc lộ trình ${courseTitle} (${bandTag}) giúp bạn nắm vững phương pháp giải quyết "${lessonTitle}", tránh các bẫy mất điểm phổ biến và áp dụng ngay vào đề thi chuẩn ${skillFocus}.`,
      chapters: [
        {
          timeSec: 0,
          title: `1. Mục tiêu bài học & Tiêu chí chấm điểm (${bandTag})`,
          bullets: [
            `Phân tích yêu cầu cốt lõi của chuyên đề: ${lessonTitle}`,
            `Hiểu cách giám khảo IELTS đánh giá kỹ năng ${skillFocus} theo 4 tiêu chí chính thức`,
            'Xác định 3 lỗi sai khiến thí sinh thường bị chững band ở dạng bài này'
          ],
          exampleEn: `Focus Skill: ${skillFocus} • Target Band: ${bandTag}`,
          exampleVi: `Nắm chắc phương pháp chuẩn ngay từ bước phân tích đề giúp tiết kiệm 30% thời gian làm bài.`,
          tip: 'Hãy chuẩn bị sẵn sổ ghi chú hoặc sử dụng mục "Ghi chú cá nhân" ngay dưới video này.',
          narration: `Welcome to ${courseTitle}. Today we focus on ${skillFocus} strategies to help you reach your target band.`
        },
        {
          timeSec: 18,
          title: '2. Phương pháp xử lý từng bước (Step-by-Step Framework)',
          bullets: [
            'Bước 1: Đọc yêu cầu đề bài và gạch chân từ khóa định vị (Keywords & Qualifiers)',
            'Bước 2: Áp dụng công thức tư duy chuẩn hóa cho dạng câu hỏi trọng tâm',
            'Bước 3: Kiểm tra lại sắc thái từ vựng, ngữ pháp và tính logic của đáp án'
          ],
          exampleEn: `${vocabSet[0].word} (${vocabSet[0].ipa}): ${vocabSet[0].example}`,
          exampleVi: `${vocabSet[0].word}: ${vocabSet[0].meaning} — ứng dụng trực tiếp vào bài thi ${skillFocus}.`,
          tip: 'Ghi nhớ từ khóa định lượng (always, only, most, rarely) vì đây là điểm bẫy quen thuộc.',
          narration: `Follow the three-step framework carefully. Notice how the word ${vocabSet[0].word} is used in academic context.`
        },
        {
          timeSec: 36,
          title: '3. Phân tích ví dụ thực chiến & So sánh đáp án',
          bullets: [
            'So sánh bài làm mức trung bình và phiên bản đã tối ưu hóa từ vựng & cấu trúc',
            `Ứng dụng bộ từ vựng ăn điểm: ${vocabSet.slice(0, 3).map(v => v.word).join(', ')}`,
            'Kỹ thuật tự rà soát lỗi trong 2 phút cuối phòng thi'
          ],
          exampleEn: `${vocabSet[1].example}`,
          exampleVi: `Ví dụ chuẩn học thuật giúp nâng điểm Lexical Resource & Grammatical Range.`,
          tip: 'Mở tab "Tài liệu & Flashcard" để nghe loa phát âm chuẩn và tải bản PDF tóm tắt bài học.',
          narration: `Compare standard answers with high-band responses. Pay attention to accuracy and natural phrasing.`
        },
        {
          timeSec: 54,
          title: '4. Tổng kết bài học & Thực hành Quiz củng cố',
          bullets: [
            `Ôn lại 5 từ vựng học thuật trọng tâm của ${lessonTitle}`,
            'Hoàn thành 3 câu Quiz chấm điểm tức thì ở tab Bài tập thực hành',
            'Đánh dấu hoàn thành bài học để tích lũy tiến độ nhận Chứng chỉ điện tử QR'
          ],
          exampleEn: 'Review → Practice → Apply → Master your IELTS Target!',
          exampleVi: 'Hoàn thành 100% các bài học trong khóa để mở khóa Chứng chỉ điện tử QR xác thực.',
          tip: 'Nếu có thắc mắc, bạn có thể gửi câu hỏi trực tiếp ở tab Hỏi đáp (Q&A) bên dưới.',
          narration: 'You have completed the lecture slides. Please complete the practice quiz and mark this lesson complete.'
        }
      ],
      vocabulary: vocabSet,
      quiz: [
        {
          q: `Từ vựng học thuật "${vocabSet[0].word}" (${vocabSet[0].ipa}) có nghĩa tiếng Việt gần nhất là gì?`,
          options: [vocabSet[0].meaning, vocabSet[2].meaning, vocabSet[3].meaning, 'từ chối tham gia'],
          answer: 0,
          explain: `"${vocabSet[0].word}" (${vocabSet[0].pos}) nghĩa là "${vocabSet[0].meaning}". Ví dụ: ${vocabSet[0].example}`
        },
        {
          q: `Khi áp dụng quy trình làm bài ${skillFocus}, bước đầu tiên quan trọng nhất là gì?`,
          options: [
            'Làm ngay câu cuối cùng trước không cần đọc yêu cầu',
            'Đọc kỹ yêu cầu đề bài và gạch chân từ khóa định vị',
            'Viết/chọn theo cảm tính mà không kiểm tra từ đồng nghĩa',
            'Bỏ qua các từ nối chuyển hướng lập luận'
          ],
          answer: 1,
          explain: 'Đọc kỹ yêu cầu (giới hạn số từ, loại câu hỏi) và gạch chân từ khóa định vị giúp tránh mất điểm oan.'
        },
        {
          q: `Từ "${vocabSet[4].word}" phù hợp nhất để điền vào câu: "${vocabSet[4].example.replace(new RegExp(vocabSet[4].word, 'i'), '_____')}"?`,
          options: [vocabSet[1].word, vocabSet[4].word, vocabSet[2].word, vocabSet[0].word],
          answer: 1,
          explain: `Đáp án đúng là "${vocabSet[4].word}" (${vocabSet[4].meaning}). Câu đầy đủ: ${vocabSet[4].example}`
        }
      ],
      qa: [
        {
          user: 'Nguyễn Thảo Linh',
          time: '2 ngày trước',
          question: `Thầy/Cô ơi, sau khi xem xong "${lessonTitle}" em nên luyện thêm bao nhiêu đề để chắc tay ạ?`,
          answer: `${instructor}: Em hãy ôn lại 5 từ vựng Flashcard, làm đạt 3/3 câu Quiz thực hành rồi áp dụng trực tiếp vào 2 bài tập mẫu trong phần Tài liệu PDF tải về nhé!`
        },
        {
          user: 'Trần Đức Minh',
          time: '5 ngày trước',
          question: 'Mình có thể xem lại bài giảng này nhiều lần không và tiến độ có tự lưu vào tài khoản không?',
          answer: `${instructor}: Có nhé! Sau khi đăng ký trọn khóa, bạn được xem lại không giới hạn (trên 1 thiết bị tại một thời điểm để bảo vệ bản quyền) và tiến độ hoàn thành được đồng bộ trực tiếp trong MySQL.`
        }
      ]
    };
  }

  function getCourseMeta(course) {
    const id = typeof course === 'string' ? course : course && course.id;
    if (COURSE_META[id]) return COURSE_META[id];
    return {
      bandTag: (course && course.level) || 'IELTS',
      levelBadge: (course && course.category) || 'Chuyên đề IELTS',
      badge: 'Khóa học nổi bật',
      gradient: 'linear-gradient(135deg, #04285a 0%, #0b5ed7 60%, #0ea5e9 100%)',
      rating: 4.8,
      reviewsCount: 240,
      studentsCount: 1120,
      totalHours: '14 giờ 30 phút',
      commitment: 'Lộ trình học thực chiến kèm chứng chỉ điện tử QR',
      instructorBio: {
        name: (course && course.instructor) || 'Giảng viên EduPrep',
        credentials: 'IELTS 8.5 Overall • Chuyên gia luyện thi',
        experience: 'Nhiều năm kinh nghiệm đào tạo luyện thi IELTS chuẩn quốc tế.',
        initials: 'EP'
      },
      outcomes: [
        'Nắm vững kiến thức nền tảng và chiến lược làm bài thực chiến',
        'Luyện tập cùng hệ thống tài liệu PDF, từ vựng IPA và Quiz chấm điểm tức thì',
        'Được cấp chứng chỉ hoàn thành điện tử có mã QR xác thực minh bạch'
      ],
      reviews: [
        {
          author: 'Học viên EduPrep VN',
          result: 'Hoàn thành 100% lộ trình',
          rating: 5,
          comment: 'Bài giảng chi tiết, giao diện học mượt và tài liệu rất sát với đề thi thực tế.'
        }
      ]
    };
  }

  function getLessonContent(course, lesson, lessonIdx = 0) {
    const key = course && lesson ? `${course.id}:${lesson.id}` : '';
    if (LESSON_BANK[key]) return LESSON_BANK[key];
    return buildFallbackLessonContent(course, lesson, lessonIdx);
  }

  return {
    getCourseMeta,
    getLessonContent
  };
});

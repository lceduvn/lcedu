import type { Question, QuestionType, ExamStructure, PassageContext } from '../types';
import { robustJsonParse, cleanJsonString, normalizeShortDecimalAnswer } from './aiService';

export interface SnippetDefinition {
  type: QuestionType | 'root';
  title: string;
  badge: string;
  badgeColor: string;
  description: string;
  requiredFields: string[];
  defaultPoints: number;
  sampleQuestion: Partial<Question>;
  jsonString: string;
}

export interface AttributeDoc {
  name: string;
  type: string;
  required: boolean;
  appliesTo: string;
  description: string;
  example: string;
}

/**
 * 10 Mẫu câu hỏi chuẩn + Khung đề thi chuẩn phục vụ cẩm nang và tính năng chèn 1-chạm
 */
export const EXAM_QUESTION_SNIPPETS: SnippetDefinition[] = [
  {
    type: 'multiple',
    title: 'Trắc nghiệm 4 lựa chọn (A, B, C, D)',
    badge: 'Phổ biến nhất',
    badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
    description: '4 phương án lựa chọn, chỉ có 1 đáp án đúng (chỉ số correct từ 0 đến 3 tương ứng A, B, C, D).',
    requiredFields: ['type', 'question', 'options (4 chuỗi)', 'correct (0..3)', 'points'],
    defaultPoints: 0.25,
    sampleQuestion: {
      type: 'multiple',
      question: 'Cho hàm số $y = x^3 - 3x + 2$. Điểm cực đại của đồ thị hàm số là:',
      options: [
        '$(-1; 4)$',
        '$(1; 0)$',
        '$(0; 2)$',
        '$(-1; 0)$'
      ],
      correct: 0,
      points: 0.25,
      explanation: 'Ta có $y\' = 3x^2 - 3 = 0 \\Leftrightarrow x = \\pm 1$. Lập bảng biến thiên suy ra điểm cực đại là $(-1; 4)$.',
      cognitiveLevel: 'thong_hieu',
    },
    jsonString: JSON.stringify(
      {
        type: 'multiple',
        question: 'Cho hàm số $y = x^3 - 3x + 2$. Điểm cực đại của đồ thị hàm số là:',
        options: [
          '$(-1; 4)$',
          '$(1; 0)$',
          '$(0; 2)$',
          '$(-1; 0)$'
        ],
        correct: 0,
        points: 0.25,
        explanation: 'Ta có $y\' = 3x^2 - 3 = 0 \\Leftrightarrow x = \\pm 1$. Lập bảng biến thiên suy ra điểm cực đại là $(-1; 4)$.',
        cognitiveLevel: 'thong_hieu'
      },
      null,
      2
    ),
  },
  {
    type: 'truefalse',
    title: 'Đúng / Sai 4 ý (Chuẩn GDPT 2018 Phần 2)',
    badge: 'Chuẩn GDPT 2018',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    description: 'Phần dẫn chung kèm 4 mệnh đề con a, b, c, d. correctAnswers là mảng 4 boolean tương ứng.',
    requiredFields: ['type', 'question', 'options (4 mệnh đề)', 'correctAnswers (4 boolean)', 'points'],
    defaultPoints: 1.0,
    sampleQuestion: {
      type: 'truefalse',
      question: 'Cho hàm số $f(x) = \\frac{2x - 1}{x + 1}$ có đồ thị $(C)$. Xét tính đúng/sai của các mệnh đề sau:',
      options: [
        'Hàm số đồng biến trên từng khoảng xác định của nó.',
        'Đồ thị $(C)$ có đường tiệm cận đứng là $x = -1$.',
        'Đồ thị $(C)$ có đường tiệm cận ngang là $y = 1$.',
        'Giao điểm hai đường tiệm cận là điểm $I(-1; 2)$.'
      ],
      correctAnswers: [true, true, false, true],
      points: 1.0,
      explanation: 'Ta có $y\' = \\frac{3}{(x+1)^2} > 0 \\forall x \\neq -1$ nên ý a đúng. TC đứng $x = -1$ (ý b đúng). TC ngang $y = 2$ nên ý c sai. Tâm đối xứng $I(-1; 2)$ nên ý d đúng.',
      cognitiveLevel: 'van_dung',
    },
    jsonString: JSON.stringify(
      {
        type: 'truefalse',
        question: 'Cho hàm số $f(x) = \\frac{2x - 1}{x + 1}$ có đồ thị $(C)$. Xét tính đúng/sai của các mệnh đề sau:',
        options: [
          'Hàm số đồng biến trên từng khoảng xác định của nó.',
          'Đồ thị $(C)$ có đường tiệm cận đứng là $x = -1$.',
          'Đồ thị $(C)$ có đường tiệm cận ngang là $y = 1$.',
          'Giao điểm hai đường tiệm cận là điểm $I(-1; 2)$.'
        ],
        correctAnswers: [true, true, false, true],
        points: 1.0,
        explanation: 'Ta có $y\' = \\frac{3}{(x+1)^2} > 0$ nên ý a đúng. TC đứng $x = -1$ (ý b đúng). TC ngang $y = 2$ nên ý c sai. Tâm đối xứng $I(-1; 2)$ nên ý d đúng.',
        cognitiveLevel: 'van_dung'
      },
      null,
      2
    ),
  },
  {
    type: 'short',
    title: 'Trả lời ngắn / Điền số (Chuẩn GDPT 2018 Phần 3)',
    badge: 'Chuẩn GDPT 2018',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    description: 'Học sinh tự giải và điền đáp số. correct BẮT BUỘC là chuỗi số thập phân/nguyên (dấu chấm, tối đa 4 ký tự, không kèm đơn vị).',
    requiredFields: ['type', 'question', 'correct (chuỗi số, vd "3.5" hoặc "-12")', 'points'],
    defaultPoints: 0.5,
    sampleQuestion: {
      type: 'short',
      question: 'Một chất điểm chuyển động với phương trình $s(t) = -t^3 + 6t^2 + 9t$ ($t$ tính bằng giây, $s$ tính bằng mét). Vận tốc lớn nhất của chất điểm đạt được là bao nhiêu m/s?',
      correct: '21',
      points: 0.5,
      explanation: 'Vận tốc $v(t) = s\'(t) = -3t^2 + 12t + 9 = -3(t - 2)^2 + 21 \\le 21$. Đạt giá trị lớn nhất là 21 khi $t = 2$.',
      cognitiveLevel: 'van_dung',
    },
    jsonString: JSON.stringify(
      {
        type: 'short',
        question: 'Một chất điểm chuyển động với phương trình $s(t) = -t^3 + 6t^2 + 9t$ ($t$ tính bằng giây, $s$ tính bằng mét). Vận tốc lớn nhất của chất điểm đạt được là bao nhiêu m/s?',
        correct: '21',
        points: 0.5,
        explanation: 'Vận tốc $v(t) = s\'(t) = -3t^2 + 12t + 9 = -3(t - 2)^2 + 21 <= 21$. Đạt giá trị lớn nhất bằng 21 khi $t = 2$.',
        cognitiveLevel: 'van_dung'
      },
      null,
      2
    ),
  },
  {
    type: 'essay',
    title: 'Tự luận kèm Barem Rubric từng bước',
    badge: 'Tự luận & Đánh giá',
    badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
    description: 'Câu hỏi tự luận có barem rubric chia nhỏ theo từng bước giúp chấm điểm minh bạch và hỗ trợ AI chấm tự động.',
    requiredFields: ['type', 'question', 'rubric (mảng các bước)', 'points'],
    defaultPoints: 2.0,
    sampleQuestion: {
      type: 'essay',
      question: 'Giải phương trình lượng giác sau: $2\\sin^2 x + \\sqrt{3}\\sin 2x = 3$.',
      correct: 'Nghiệm của phương trình là $x = \\frac{\\pi}{3} + k\\pi$ ($k \\in \\mathbb{Z}$).',
      rubric: [
        { step: 1, description: 'Hạ bậc hoặc biến đổi về phương trình thuần nhất bậc 2 theo sin và cos', points: 0.5 },
        { step: 2, description: 'Biến đổi về dạng cơ bản $\\sin(2x - \\frac{\\pi}{6}) = 1$ hoặc giải nghiệm', points: 1.0 },
        { step: 3, description: 'Kết luận họ nghiệm đúng $x = \\frac{\\pi}{3} + k\\pi$', points: 0.5 }
      ],
      points: 2.0,
      explanation: 'Phương trình $\\Leftrightarrow 1 - \\cos 2x + \\sqrt{3}\\sin 2x = 3 \\Leftrightarrow \\sqrt{3}\\sin 2x - \\cos 2x = 2 \\Leftrightarrow \\sin(2x - \\pi/6) = 1$.',
      cognitiveLevel: 'van_dung_cao',
    },
    jsonString: JSON.stringify(
      {
        type: 'essay',
        question: 'Giải phương trình lượng giác sau: $2\\sin^2 x + \\sqrt{3}\\sin 2x = 3$.',
        correct: 'Nghiệm của phương trình là $x = \\frac{\\pi}{3} + k\\pi$ ($k \\in \\mathbb{Z}$).',
        rubric: [
          { step: 1, description: 'Hạ bậc hoặc biến đổi về phương trình thuần nhất bậc 2 theo sin và cos', points: 0.5 },
          { step: 2, description: 'Biến đổi về dạng cơ bản $\\sin(2x - \\frac{\\pi}{6}) = 1$ hoặc giải nghiệm', points: 1.0 },
          { step: 3, description: 'Kết luận họ nghiệm đúng $x = \\frac{\\pi}{3} + k\\pi$', points: 0.5 }
        ],
        points: 2.0,
        explanation: 'Phương trình tương đương với $\\sin(2x - \\pi/6) = 1$.',
        cognitiveLevel: 'van_dung_cao'
      },
      null,
      2
    ),
  },
  {
    type: 'matching',
    title: 'Nối cặp 2 Cột (Cột A - Cột B)',
    badge: 'Tương tác trực quan',
    badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    description: 'Học sinh kéo nối hoặc chọn cặp tương ứng giữa hai vế trái (left) và phải (right).',
    requiredFields: ['type', 'question', 'pairs (mảng các cặp nối đúng)', 'points'],
    defaultPoints: 1.0,
    sampleQuestion: {
      type: 'matching',
      question: 'Hãy nối mỗi hàm số ở cột bên trái với tập xác định tương ứng ở cột bên phải:',
      pairs: [
        { id: '1', left: '$y = \\frac{1}{x - 2}$', right: '$\\mathbb{R} \\setminus \\{2\\}$' },
        { id: '2', left: '$y = \\sqrt{x - 2}$', right: '$[2; +\\infty)$' },
        { id: '3', left: '$y = \\ln(x - 2)$', right: '$(2; +\\infty)$' },
        { id: '4', left: '$y = \\frac{1}{\\sqrt{2 - x}}$', right: '$(-\\infty; 2)$' }
      ],
      points: 1.0,
      explanation: 'Điều kiện xác định: mẫu khác 0, biểu thức dưới căn bậc hai không âm, biểu thức dưới logarit dương.',
      cognitiveLevel: 'thong_hieu',
    },
    jsonString: JSON.stringify(
      {
        type: 'matching',
        question: 'Hãy nối mỗi hàm số ở cột bên trái với tập xác định tương ứng ở cột bên phải:',
        pairs: [
          { id: '1', left: '$y = \\frac{1}{x - 2}$', right: '$\\mathbb{R} \\setminus \\{2\\}$' },
          { id: '2', left: '$y = \\sqrt{x - 2}$', right: '$[2; +\\infty)$' },
          { id: '3', left: '$y = \\ln(x - 2)$', right: '$(2; +\\infty)$' },
          { id: '4', left: '$y = \\frac{1}{\\sqrt{2 - x}}$', right: '$(-\\infty; 2)$' }
        ],
        points: 1.0,
        explanation: 'Điều kiện xác định: mẫu khác 0, trong căn không âm, trong logarit dương.',
        cognitiveLevel: 'thong_hieu'
      },
      null,
      2
    ),
  },
  {
    type: 'cloze',
    title: 'Điền khuyết vị trí [1], [2]...',
    badge: 'Đọc hiểu & Ngôn ngữ',
    badgeColor: 'bg-teal-50 text-teal-700 border-teal-200',
    description: 'Câu hỏi chứa các mã [1], [2] trong nội dung. Mảng blanks định nghĩa các lựa chọn và đáp án đúng cho từng vị trí.',
    requiredFields: ['type', 'question (chứa [1], [2])', 'blanks', 'points'],
    defaultPoints: 1.0,
    sampleQuestion: {
      type: 'cloze',
      question: 'Trong mặt phẳng $Oxy$, đường thẳng $(d)$ có vectơ chỉ phương $\\vec{u} = (a; b)$ thì vectơ pháp tuyến của nó là [1]. Nếu $(d)$ đi qua điểm $M(x_0; y_0)$ thì phương trình tổng quát có dạng [2].',
      blanks: [
        {
          id: '1',
          options: ['$\\vec{n} = (-b; a)$', '$\\vec{n} = (a; -b)$', '$\\vec{n} = (b; a)$'],
          correct: '$\\vec{n} = (-b; a)$'
        },
        {
          id: '2',
          options: ['$-b(x - x_0) + a(y - y_0) = 0$', '$a(x - x_0) + b(y - y_0) = 0$', '$b(x - x_0) + a(y - y_0) = 0$'],
          correct: '$-b(x - x_0) + a(y - y_0) = 0$'
        }
      ],
      points: 1.0,
      explanation: 'Hai vectơ vuông góc có tích vô hướng bằng 0: $a(-b) + b(a) = 0$. Phương trình đường thẳng đi qua điểm với VTPT.',
      cognitiveLevel: 'nhan_biet',
    },
    jsonString: JSON.stringify(
      {
        type: 'cloze',
        question: 'Trong mặt phẳng $Oxy$, đường thẳng $(d)$ có vectơ chỉ phương $\\vec{u} = (a; b)$ thì vectơ pháp tuyến của nó là [1]. Nếu $(d)$ đi qua điểm $M(x_0; y_0)$ thì phương trình tổng quát có dạng [2].',
        blanks: [
          {
            id: '1',
            options: ['$\\vec{n} = (-b; a)$', '$\\vec{n} = (a; -b)$', '$\\vec{n} = (b; a)$'],
            correct: '$\\vec{n} = (-b; a)$'
          },
          {
            id: '2',
            options: ['$-b(x - x_0) + a(y - y_0) = 0$', '$a(x - x_0) + b(y - y_0) = 0$', '$b(x - x_0) + a(y - y_0) = 0$'],
            correct: '$-b(x - x_0) + a(y - y_0) = 0$'
          }
        ],
        points: 1.0,
        explanation: 'Hai vectơ vuông góc có tích vô hướng bằng 0.',
        cognitiveLevel: 'nhan_biet'
      },
      null,
      2
    ),
  },
  {
    type: 'ordering',
    title: 'Sắp xếp theo thứ tự (Quy trình / Logic)',
    badge: 'Thao tác tư duy',
    badgeColor: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    description: 'Học sinh kéo thả để sắp xếp các bước. items khai báo theo đúng thứ tự chuẩn từ đầu đến cuối.',
    requiredFields: ['type', 'question', 'items (sắp theo thứ tự ĐÚNG)', 'points'],
    defaultPoints: 1.0,
    sampleQuestion: {
      type: 'ordering',
      question: 'Hãy sắp xếp các bước sau theo đúng quy trình khảo sát sự biến thiên và vẽ đồ thị hàm số:',
      items: [
        { id: 'step_1', text: 'Tìm tập xác định của hàm số' },
        { id: 'step_2', text: 'Tính đạo hàm $y\'$ và tìm các điểm tại đó $y\' = 0$ hoặc không xác định' },
        { id: 'step_3', text: 'Tìm các giới hạn tại vô cực và các đường tiệm cận (nếu có)' },
        { id: 'step_4', text: 'Lập bảng biến thiên của hàm số' },
        { id: 'step_5', text: 'Xác định các điểm đặc biệt và vẽ đồ thị' }
      ],
      points: 1.0,
      explanation: 'Quy trình chuẩn gồm: TXĐ -> Đạo hàm & nghiệm -> Tiệm cận -> BBT -> Vẽ đồ thị.',
      cognitiveLevel: 'thong_hieu',
    },
    jsonString: JSON.stringify(
      {
        type: 'ordering',
        question: 'Hãy sắp xếp các bước sau theo đúng quy trình khảo sát sự biến thiên và vẽ đồ thị hàm số:',
        items: [
          { id: 'step_1', text: 'Tìm tập xác định của hàm số' },
          { id: 'step_2', text: 'Tính đạo hàm $y\'$ và tìm các điểm tại đó $y\' = 0$ hoặc không xác định' },
          { id: 'step_3', text: 'Tìm các giới hạn tại vô cực và các đường tiệm cận (nếu có)' },
          { id: 'step_4', text: 'Lập bảng biến thiên của hàm số' },
          { id: 'step_5', text: 'Xác định các điểm đặc biệt và vẽ đồ thị' }
        ],
        points: 1.0,
        explanation: 'Quy trình chuẩn gồm: TXĐ -> Đạo hàm & nghiệm -> Tiệm cận -> BBT -> Vẽ đồ thị.',
        cognitiveLevel: 'thong_hieu'
      },
      null,
      2
    ),
  },
  {
    type: 'multiselect',
    title: 'Nhiều đáp án đúng (ĐGNL / SAT)',
    badge: 'ĐGNL / Nâng cao',
    badgeColor: 'bg-violet-50 text-violet-700 border-violet-200',
    description: 'Trắc nghiệm cho phép tích chọn nhiều đáp án. correct là mảng các chỉ số đúng (ví dụ [0, 2]).',
    requiredFields: ['type', 'question', 'options', 'correct (mảng chỉ số đúng)', 'points'],
    defaultPoints: 1.0,
    sampleQuestion: {
      type: 'multiselect',
      question: 'Trong các hàm số sau đây, những hàm số nào đồng biến trên toàn trục số $\\mathbb{R}$? (Chọn tất cả các phương án đúng)',
      options: [
        '$y = x^3 + 2x - 1$',
        '$y = x^4 + 2x^2 + 1$',
        '$y = 2x + \\sin x$',
        '$y = \\frac{x - 1}{x + 1}$'
      ],
      correct: [0, 2],
      partialCredit: true,
      points: 1.0,
      explanation: 'Ý 1: $y\' = 3x^2 + 2 > 0 \\forall x$. Ý 3: $y\' = 2 + \\cos x \\ge 1 > 0 \\forall x$. Cả hai đều đồng biến trên $\\mathbb{R}$.',
      cognitiveLevel: 'van_dung',
    },
    jsonString: JSON.stringify(
      {
        type: 'multiselect',
        question: 'Trong các hàm số sau đây, những hàm số nào đồng biến trên toàn trục số $\\mathbb{R}$? (Chọn tất cả các phương án đúng)',
        options: [
          '$y = x^3 + 2x - 1$',
          '$y = x^4 + 2x^2 + 1$',
          '$y = 2x + \\sin x$',
          '$y = \\frac{x - 1}{x + 1}$'
        ],
        correct: [0, 2],
        partialCredit: true,
        points: 1.0,
        explanation: 'Ý 1: $y\' = 3x^2 + 2 > 0 \\forall x$. Ý 3: $y\' = 2 + \\cos x >= 1 > 0 \\forall x$.',
        cognitiveLevel: 'van_dung'
      },
      null,
      2
    ),
  },
  {
    type: 'grouping',
    title: 'Phân loại đối tượng vào nhóm',
    badge: 'Tương tác kéo thả',
    badgeColor: 'bg-rose-50 text-rose-700 border-rose-200',
    description: 'Chia các đối tượng/thẻ (items) vào từng nhóm danh mục phù hợp (categories).',
    requiredFields: ['type', 'question', 'categories', 'items (kèm categoryId tương ứng)', 'points'],
    defaultPoints: 1.0,
    sampleQuestion: {
      type: 'grouping',
      question: 'Phân loại các số sau vào hai nhóm: Số hữu tỉ và Số vô tỉ:',
      categories: [
        { id: 'cat_huu_ti', name: 'Số hữu tỉ' },
        { id: 'cat_vo_ti', name: 'Số vô tỉ' }
      ],
      items: [
        { id: 'item_1', text: '$\\frac{3}{4}$', categoryId: 'cat_huu_ti' },
        { id: 'item_2', text: '$\\sqrt{2}$', categoryId: 'cat_vo_ti' },
        { id: 'item_3', text: '$-5$', categoryId: 'cat_huu_ti' },
        { id: 'item_4', text: '$\\pi$', categoryId: 'cat_vo_ti' },
        { id: 'item_5', text: '$0.333...$', categoryId: 'cat_huu_ti' }
      ],
      points: 1.0,
      explanation: 'Số hữu tỉ viết được dưới dạng phân số $a/b$. Số vô tỉ là số thập phân vô hạn không tuần hoàn.',
      cognitiveLevel: 'nhan_biet',
    },
    jsonString: JSON.stringify(
      {
        type: 'grouping',
        question: 'Phân loại các số sau vào hai nhóm: Số hữu tỉ và Số vô tỉ:',
        categories: [
          { id: 'cat_huu_ti', name: 'Số hữu tỉ' },
          { id: 'cat_vo_ti', name: 'Số vô tỉ' }
        ],
        items: [
          { id: 'item_1', text: '$\\frac{3}{4}$', categoryId: 'cat_huu_ti' },
          { id: 'item_2', text: '$\\sqrt{2}$', categoryId: 'cat_vo_ti' },
          { id: 'item_3', text: '$-5$', categoryId: 'cat_huu_ti' },
          { id: 'item_4', text: '$\\pi$', categoryId: 'cat_vo_ti' },
          { id: 'item_5', text: '$0.333...$', categoryId: 'cat_huu_ti' }
        ],
        points: 1.0,
        explanation: 'Số hữu tỉ biểu diễn được dạng phân số. Số vô tỉ là số thập phân vô hạn không tuần hoàn.',
        cognitiveLevel: 'nhan_biet'
      },
      null,
      2
    ),
  },
  {
    type: 'error_identification',
    title: 'Tìm lỗi sai trong câu và sửa lại',
    badge: 'Ngoại ngữ & Văn bản',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    description: 'Trong đoạn văn có các vị trí [A], [B], [C], [D]. Một vị trí có lỗi (isError: true), kèm từ sửa đúng.',
    requiredFields: ['type', 'question', 'underlines', 'correctCorrection', 'points'],
    defaultPoints: 0.5,
    sampleQuestion: {
      type: 'error_identification',
      question: 'Find the underlined part that needs correction: Neither of the students [A] have [B] finished [C] their assignment [D] yet.',
      underlines: [
        { id: 'A', text: 'the students', isError: false },
        { id: 'B', text: 'have', isError: true },
        { id: 'C', text: 'finished', isError: false },
        { id: 'D', text: 'their assignment', isError: false }
      ],
      correctCorrection: 'has',
      points: 0.5,
      explanation: '"Neither of + danh từ số nhiều" đi với động từ số ít, do đó phải sửa "have" thành "has".',
      cognitiveLevel: 'thong_hieu',
    },
    jsonString: JSON.stringify(
      {
        type: 'error_identification',
        question: 'Find the underlined part that needs correction: Neither of the students [A] have [B] finished [C] their assignment [D] yet.',
        underlines: [
          { id: 'A', text: 'the students', isError: false },
          { id: 'B', text: 'have', isError: true },
          { id: 'C', text: 'finished', isError: false },
          { id: 'D', text: 'their assignment', isError: false }
        ],
        correctCorrection: 'has',
        points: 0.5,
        explanation: '"Neither of + N số nhiều" đi với động từ số ít, nên "have" -> "has".',
        cognitiveLevel: 'thong_hieu'
      },
      null,
      2
    ),
  },
];

/**
 * Mẫu khung toàn bộ đề thi chuẩn đầy đủ
 */
export const FULL_EXAM_TEMPLATE = {
  title: 'Đề kiểm tra định kỳ môn Toán học',
  grade: '12',
  subject: 'Toán học',
  examType: 'GDPT 2018',
  matrixDuration: 90,
  fullDuration: 90,
  author: 'Tổ Chuyên Môn',
  passages: [
    {
      id: 'p1',
      title: 'Tình huống tối ưu chi phí sản xuất thực tế',
      content: 'Một doanh nghiệp dự định sản xuất vỏ hộp sữa dạng hình trụ tròn có thể tích $V = 500\\text{ cm}^3$. Chi phí làm nắp và đáy là 120 đồng/cm², chi phí làm thân hộp xung quanh là 80 đồng/cm²...'
    }
  ],
  questions: EXAM_QUESTION_SNIPPETS.slice(0, 3).map((s) => s.sampleQuestion as Question)
};

/**
 * Bảng tra cứu thuộc tính (Cheat Sheet) cho giáo viên
 */
export const EXAM_ATTRIBUTE_DOCS: AttributeDoc[] = [
  {
    name: 'title',
    type: 'string',
    required: false,
    appliesTo: 'Cấu trúc đề (Root)',
    description: 'Tiêu đề hiển thị của bài kiểm tra.',
    example: '"Đề kiểm tra giữa kỳ 1 Toán 12"'
  },
  {
    name: 'subject',
    type: 'string',
    required: false,
    appliesTo: 'Cấu trúc đề (Root)',
    description: 'Môn học (Toán học, Vật lí, Hóa học, Sinh học, Tiếng Anh...).',
    example: '"Toán học"'
  },
  {
    name: 'grade',
    type: 'string',
    required: false,
    appliesTo: 'Cấu trúc đề (Root)',
    description: 'Khối lớp học.',
    example: '"12"'
  },
  {
    name: 'matrixDuration',
    type: 'number',
    required: false,
    appliesTo: 'Cấu trúc đề (Root)',
    description: 'Thời gian làm bài chính thức tính bằng số phút.',
    example: '90'
  },
  {
    name: 'passages',
    type: 'Array<Passage>',
    required: false,
    appliesTo: 'Cấu trúc đề (Root)',
    description: 'Danh sách bài đọc/ngữ liệu dùng chung. Mỗi bài có id, title, content.',
    example: '[{ "id": "p1", "title": "Bài đọc 1", "content": "..." }]'
  },
  {
    name: 'type',
    type: 'string',
    required: true,
    appliesTo: 'Mọi câu hỏi',
    description: 'Định dạng câu hỏi: "multiple", "truefalse", "short", "essay", "matching", "cloze", "ordering", "multiselect", "grouping", "error_identification".',
    example: '"multiple"'
  },
  {
    name: 'question',
    type: 'string',
    required: true,
    appliesTo: 'Mọi câu hỏi',
    description: 'Nội dung đề bài câu hỏi (hỗ trợ công thức Toán KaTeX $...$).',
    example: '"Tìm nguyên hàm của $f(x) = 2x$"'
  },
  {
    name: 'points',
    type: 'number',
    required: true,
    appliesTo: 'Mọi câu hỏi',
    description: 'Điểm số của câu hỏi khi làm đúng hoàn toàn.',
    example: '0.25'
  },
  {
    name: 'explanation',
    type: 'string',
    required: false,
    appliesTo: 'Mọi câu hỏi',
    description: 'Lời giải chi tiết từng bước bằng tiếng Việt giúp học sinh tự học.',
    example: '"Ta có F(x) = x^2 + C."'
  },
  {
    name: 'cognitiveLevel',
    type: 'string',
    required: false,
    appliesTo: 'Mọi câu hỏi',
    description: 'Mức độ nhận thức GDPT: "nhan_biet" | "thong_hieu" | "van_dung" | "van_dung_cao".',
    example: '"thong_hieu"'
  },
  {
    name: 'passageId',
    type: 'string',
    required: false,
    appliesTo: 'Mọi câu hỏi',
    description: 'ID của bài đọc mà câu hỏi này thuộc về (khớp với id trong passages).',
    example: '"p1"'
  },
  {
    name: 'options',
    type: 'string[]',
    required: true,
    appliesTo: 'multiple, truefalse, multiselect',
    description: 'Mảng các phương án lựa chọn hoặc mệnh đề a, b, c, d.',
    example: '["Phương án A", "Phương án B", "Phương án C", "Phương án D"]'
  },
  {
    name: 'correct',
    type: 'number | string | number[]',
    required: true,
    appliesTo: 'multiple (0..3), short (string), multiselect (number[])',
    description: 'Chỉ số phương án đúng hoặc giá trị chuỗi số thập phân cần điền.',
    example: '0 (cho trắc nghiệm) hoặc "3.14" (cho điền số)'
  },
  {
    name: 'correctAnswers',
    type: 'boolean[]',
    required: true,
    appliesTo: 'truefalse',
    description: 'Mảng 4 giá trị Đúng/Sai tương ứng 4 ý [a, b, c, d].',
    example: '[true, false, false, true]'
  },
  {
    name: 'rubric',
    type: 'RubricStep[]',
    required: true,
    appliesTo: 'essay',
    description: 'Mảng các bước chấm chi tiết: [{ step: 1, description: "...", points: 0.5 }].',
    example: '[{ "step": 1, "description": "Viết công thức", "points": 0.5 }]'
  },
  {
    name: 'pairs',
    type: 'MatchingPair[]',
    required: true,
    appliesTo: 'matching',
    description: 'Mảng các cặp nối đúng: [{ id: "1", left: "...", right: "..." }].',
    example: '[{ "id": "1", "left": "Cột A", "right": "Cột B" }]'
  },
  {
    name: 'blanks',
    type: 'ClozeBlank[]',
    required: true,
    appliesTo: 'cloze',
    description: 'Mảng các vị trí khuyết [1], [2] kèm options và đáp án correct.',
    example: '[{ "id": "1", "options": ["A", "B"], "correct": "A" }]'
  },
  {
    name: 'items',
    type: 'Array',
    required: true,
    appliesTo: 'ordering, grouping',
    description: 'Mảng các mục sắp xếp hoặc các thẻ phân loại nhóm.',
    example: '[{ "id": "step_1", "text": "Bước 1" }]'
  }
];

export interface SyntaxAnalysisResult {
  isValid: boolean;
  lineCount: number;
  charCount: number;
  errorLine?: number;
  errorColumn?: number;
  errorMessage?: string;
  errorSnippet?: string;
  errorSuggestion?: string;
  // Stats if valid
  questionCount?: number;
  totalPoints?: number;
  typeBreakdown?: Record<string, number>;
  passageCount?: number;
}

/**
 * Phân tích cú pháp JSON theo thời gian thực và trích xuất vị trí lỗi chính xác
 */
export function analyzeJsonCode(text: string): SyntaxAnalysisResult {
  const lineCount = text ? text.split('\n').length : 0;
  const charCount = text ? text.length : 0;

  if (!text || !text.trim()) {
    return {
      isValid: true,
      lineCount: 0,
      charCount: 0,
      questionCount: 0,
      totalPoints: 0,
      typeBreakdown: {},
      passageCount: 0,
    };
  }

  // 1. Thử parse trực tiếp với JSON.parse chuẩn
  try {
    const parsed = JSON.parse(text);

    // Tính toán số liệu thống kê
    let qs: any[] = [];
    let pCount = 0;
    if (Array.isArray(parsed)) {
      qs = parsed;
    } else if (parsed && typeof parsed === 'object') {
      if (Array.isArray(parsed.questions)) qs = parsed.questions;
      else if (Array.isArray(parsed.data)) qs = parsed.data;
      if (Array.isArray(parsed.passages)) pCount = parsed.passages.length;
    }

    const typeBreakdown: Record<string, number> = {};
    let totalPoints = 0;

    qs.forEach((q) => {
      if (!q || typeof q !== 'object') return;
      const type = q.type || 'multiple';
      typeBreakdown[type] = (typeBreakdown[type] || 0) + 1;
      const pt = typeof q.points === 'number' ? q.points : (type === 'truefalse' ? 1.0 : type === 'short' ? 0.5 : 0.25);
      totalPoints += pt;
    });

    return {
      isValid: true,
      lineCount,
      charCount,
      questionCount: qs.length,
      totalPoints: Math.round(totalPoints * 100) / 100,
      typeBreakdown,
      passageCount: pCount,
    };
  } catch (err: any) {
    // Phân tích lỗi cú pháp để tìm dòng và cột
    const rawMsg = err?.message || String(err);
    let errorLine = 1;
    let errorColumn = 1;
    let errorSuggestion = 'Vui lòng kiểm tra lại cấu trúc đóng/mở ngoặc và dấu phẩy.';

    // Thử trích xuất vị trí ký tự từ thông báo lỗi của V8 ("at position 1234")
    const posMatch = rawMsg.match(/position\s+(\d+)/i);
    const lineColMatch = rawMsg.match(/line\s+(\d+)\s+column\s+(\d+)/i);

    if (lineColMatch) {
      errorLine = parseInt(lineColMatch[1], 10);
      errorColumn = parseInt(lineColMatch[2], 10);
    } else if (posMatch) {
      const pos = parseInt(posMatch[1], 10);
      const slice = text.substring(0, Math.min(pos, text.length));
      const lines = slice.split('\n');
      errorLine = lines.length;
      errorColumn = lines[lines.length - 1].length + 1;
    }

    // Trích xuất đoạn mã xung quanh dòng lỗi
    const allLines = text.split('\n');
    const offendingLine = allLines[errorLine - 1] || '';
    const prevLine = errorLine > 1 ? allLines[errorLine - 2] : '';

    // Gợi ý thông minh dựa trên ngữ cảnh
    if (offendingLine.includes('“') || offendingLine.includes('”') || offendingLine.includes('’') || offendingLine.includes('‘')) {
      errorSuggestion = 'Phát hiện dấu ngoặc kép cong hoặc nháy đơn dạng Word. JSON chỉ chấp nhận dấu ngoặc kép thẳng ASCII `"`. Nhấn "Format" để tự động sửa.';
    } else if (
      (offendingLine.match(/"/g) || []).length > 2 &&
      (offendingLine.includes('question') || offendingLine.includes('explanation') || offendingLine.includes('correct') || offendingLine.includes('options'))
    ) {
      errorSuggestion = 'CẢNH BÁO QUY TẮC: Phát hiện có dấu ngoặc kép `"` nằm bên trong nội dung câu hỏi, câu trả lời, đáp án hoặc lời giải thích làm đóng chuỗi sớm và vỡ mã JSON! Vui lòng xóa hoặc thay bằng dấu nháy đơn \'...\' hoặc nhấn "Format" / "Tự động sửa lỗi".';
    } else if (offendingLine.trim().endsWith(',') && (allLines[errorLine]?.trim() === '}' || allLines[errorLine]?.trim() === ']')) {
      errorSuggestion = 'Dư thừa dấu phẩy `,` ở cuối phần tử trước ngoặc đóng `}` hoặc `]`.';
    } else if (prevLine.trim() && !prevLine.trim().endsWith(',') && !prevLine.trim().endsWith('{') && !prevLine.trim().endsWith('[')) {
      errorSuggestion = `Có thể đang thiếu dấu phẩy \`,\` ở cuối dòng trước đó (dòng ${errorLine - 1}).`;
    } else if (rawMsg.includes('Unexpected token') || rawMsg.includes('Unexpected end')) {
      if (rawMsg.includes('Unexpected end of JSON input')) {
        errorSuggestion = 'Cấu trúc JSON bị kết thúc đột ngột. Có thể bạn chưa đóng đủ dấu ngoặc `}` hoặc `]`.';
      } else {
        errorSuggestion = 'Kiểm tra xem có dấu ngoặc kép `"` bị lồng bên trong câu hỏi/đáp án/giải thích không (hãy đổi thành nháy đơn \'...\'), hoặc kiểm tra dấu hai chấm `:` và dấu phẩy `,`.';
      }
    }

    // Rút gọn thông báo lỗi V8 sang tiếng Việt thân thiện
    let cleanMsg = rawMsg;
    if (rawMsg.includes('Unexpected token')) {
      cleanMsg = 'Ký tự hoặc dấu không hợp lệ trong cấu trúc JSON.';
    } else if (rawMsg.includes('Unexpected end of JSON input')) {
      cleanMsg = 'Chưa đóng hết các cặp ngoặc nhọn `{}` hoặc ngoặc vuông `[]`.';
    } else if (rawMsg.includes('Expected double-quoted property name')) {
      cleanMsg = 'Tên thuộc tính bắt buộc phải được đặt trong dấu ngoặc kép `"`.';
    }

    return {
      isValid: false,
      lineCount,
      charCount,
      errorLine,
      errorColumn,
      errorMessage: cleanMsg,
      errorSnippet: offendingLine.trim() || undefined,
      errorSuggestion,
    };
  }
}

/**
 * Chèn một mẫu câu hỏi vào chuỗi JSON hiện có một cách an toàn và thông minh
 */
function convertToCompactQuestion(snippet: Partial<Question>): any {
  const qObj: any = {};
  if (snippet.id) qObj.id = snippet.id;
  const t = snippet.type || 'multiple';
  if (t === 'multiple') {
    qObj.t = 'mc';
    qObj.q = snippet.question || '';
    qObj.opts = (snippet as any).options || ['', '', '', ''];
    qObj.ans = (snippet as any).correct ?? 0;
  } else if (t === 'truefalse') {
    qObj.t = 'tf';
    qObj.q = snippet.question || '';
    qObj.opts = (snippet as any).options || ['', '', '', ''];
    qObj.ans = (snippet as any).correctAnswers || [true, false, false, false];
  } else if (t === 'short') {
    qObj.t = 'sa';
    qObj.q = snippet.question || '';
    qObj.ans = (snippet as any).correct ?? '';
  } else if (t === 'essay') {
    qObj.t = 'es';
    qObj.q = snippet.question || '';
    if ((snippet as any).correct) qObj.ans = (snippet as any).correct;
    if ((snippet as any).allowAttachments) qObj.attach = true;
    if ((snippet as any).rubric) qObj.rubric = (snippet as any).rubric;
  } else if (t === 'matching') {
    qObj.t = 'ma';
    qObj.q = snippet.question || '';
    qObj.pairs = ((snippet as any).pairs || []).map((p: any) => [p.left, p.right]);
  } else if (t === 'cloze') {
    qObj.t = 'cl';
    qObj.q = snippet.question || '';
    qObj.blanks = ((snippet as any).blanks || []).map((b: any) => (typeof b === 'string' ? b : b.correct));
  } else if (t === 'ordering') {
    qObj.t = 'od';
    qObj.q = snippet.question || '';
    qObj.items = ((snippet as any).items || []).map((it: any) => (typeof it === 'string' ? it : it.text));
  } else if (t === 'multiselect') {
    qObj.t = 'ms';
    qObj.q = snippet.question || '';
    qObj.opts = (snippet as any).options || [];
    qObj.ans = (snippet as any).correct || [];
  } else if (t === 'grouping') {
    qObj.t = 'gr';
    qObj.q = snippet.question || '';
    qObj.cats = ((snippet as any).categories || []).map((c: any) => c.name);
    qObj.items = ((snippet as any).items || []).map((it: any) => ({ text: it.text, cat: Number(it.categoryId) || 0 }));
  } else if (t === 'error_identification') {
    qObj.t = 'ei';
    qObj.q = snippet.question || '';
    qObj.parts = ((snippet as any).underlines || []).map((p: any) => ({ id: p.id, text: p.text, err: !!p.isError }));
    qObj.correct = (snippet as any).correctCorrection || '';
  }

  if (snippet.points !== undefined && snippet.points !== 0.25) qObj.pts = snippet.points;
  if (snippet.explanation) qObj.exp = snippet.explanation;
  if (snippet.cognitiveLevel) qObj.level = snippet.cognitiveLevel;
  if (snippet.passageId) qObj.pid = snippet.passageId;
  return qObj;
}

export function insertQuestionSnippet(currentJson: string, snippet: Partial<Question>): string {
  // Nếu rỗng, tạo mới đối tượng đề thi chứa câu hỏi này
  if (!currentJson || !currentJson.trim()) {
    const base = {
      e: 'e:1.10.23.2329',
      title: 'Đề thi mới',
      grade: '12',
      sub: 'toan',
      type: 'gk',
      mTime: 45,
      fTime: 90,
      qs: [convertToCompactQuestion(snippet)],
    };
    return JSON.stringify(base, null, 2);
  }

  try {
    const parsed = robustJsonParse(currentJson);

    if (Array.isArray(parsed)) {
      parsed.push(snippet);
      return JSON.stringify(parsed, null, 2);
    }

    if (parsed && typeof parsed === 'object') {
      if (Array.isArray(parsed.qs)) {
        parsed.qs.push(convertToCompactQuestion(snippet));
        return JSON.stringify(parsed, null, 2);
      }
      if (!Array.isArray(parsed.questions)) {
        parsed.questions = [];
      }
      parsed.questions.push(snippet);
      return JSON.stringify(parsed, null, 2);
    }
  } catch (_) {
    // Nếu parse thất bại (đang có lỗi cú pháp dở dang), chèn trực tiếp chuỗi vào cuối
  }

  // Fallback: Ghép chuỗi snippet vào trước dấu đóng ] của questions/qs nếu tìm thấy
  const qIndex = currentJson.lastIndexOf(']');
  if (qIndex !== -1) {
    const toInsert = currentJson.includes('"qs"') ? convertToCompactQuestion(snippet) : snippet;
    const snippetStr = JSON.stringify(toInsert, null, 2)
      .split('\n')
      .map((l) => '    ' + l)
      .join('\n');
    const before = currentJson.substring(0, qIndex).trimEnd();
    const needsComma = before.endsWith('}') || before.endsWith(']');
    const after = currentJson.substring(qIndex);
    return `${before}${needsComma ? ',\n' : '\n'}${snippetStr}\n  ${after}`;
  }

  return currentJson + '\n\n' + JSON.stringify(snippet, null, 2);
}

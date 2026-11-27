# -*- coding: utf-8 -*-
"""
Script tao file Word (.docx) tron bo 02 Phieu khao sat hoc sinh (Truoc & Sau thuc nghiem)
day du ca hai bieu mau phuc vu Ho so Nghien cuu KHKT LC Edu - THPT Loc An
"""

import os
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

def set_cell_background(cell, fill_hex):
    shading_elm = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shading_elm)

def set_cell_margins(cell, top=100, bottom=100, left=140, right=140):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement('w:tcMar')
    for m, val in [('w:top', top), ('w:bottom', bottom), ('w:left', left), ('w:right', right)]:
        node = OxmlElement(m)
        node.set(qn('w:w'), str(val))
        node.set(qn('w:type'), 'dxa')
        tcMar.append(node)
    tcPr.append(tcMar)

def set_table_borders(table, color="D1D5DB", sz="4", val="single"):
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>\n'
        f'  <w:top w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>\n'
        f'  <w:bottom w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>\n'
        f'  <w:left w:val="none"/>\n'
        f'  <w:right w:val="none"/>\n'
        f'  <w:insideH w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>\n'
        f'  <w:insideV w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>\n'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)

def add_survey_1(doc, PRIMARY_COLOR, TEXT_COLOR, MUTED_COLOR):
    table_header = doc.add_table(rows=1, cols=2)
    table_header.alignment = WD_TABLE_ALIGNMENT.CENTER
    table_header.columns[0].width = Inches(4.3)
    table_header.columns[1].width = Inches(2.3)
    
    c0 = table_header.cell(0, 0)
    p0 = c0.paragraphs[0]
    p0.add_run("TRƯỜNG THPT LỘC AN\n").font.bold = True
    p0.add_run("DỰ ÁN NGHIÊN CỨU KHOA HỌC KỸ THUẬT").font.italic = True
    
    c1 = table_header.cell(0, 1)
    p1 = c1.paragraphs[0]
    p1.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r1_1 = p1.add_run("MẪU KHẢO SÁT SỐ 01\n")
    r1_1.font.bold = True
    r1_1.font.color.rgb = PRIMARY_COLOR
    p1.add_run("(Trước thực nghiệm sư phạm)").font.size = Pt(9.5)
    
    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_before = Pt(8)
    p_title.paragraph_format.space_after = Pt(4)
    r_title = p_title.add_run("KHẢO SÁT CẢM NHẬN & TRẢI NGHIỆM HỌC TẬP\nCHUYÊN ĐỀ 'DAO ĐỘNG CƠ HỌC' - VẬT LÍ 11\n")
    r_title.font.size = Pt(14)
    r_title.font.bold = True
    r_title.font.color.rgb = PRIMARY_COLOR

    p_intro = doc.add_paragraph()
    p_intro.paragraph_format.space_after = Pt(8)
    p_intro.add_run(
        "Chào các em học sinh khối 11 THPT Lộc An! Phiếu khảo sát này nhằm lắng nghe những cảm nhận, trải nghiệm "
        "và khó khăn thực tế của các em khi học môn Vật lí, đặc biệt là chuyên đề 'Dao động cơ học'. "
        "Mọi câu trả lời đều là ẨN DANH và KHÔNG dùng để chấm điểm hay xếp loại học tập. Cảm ơn các em!"
    ).font.italic = True

    p_s1 = doc.add_paragraph()
    p_s1.paragraph_format.space_before = Pt(6)
    p_s1.add_run("I. CẢM NHẬN CHUNG VỀ MÔN VẬT LÍ 11").font.bold = True

    p_q1 = doc.add_paragraph()
    p_q1.add_run("Câu 1. Mức độ hứng thú và cảm xúc của em đối với môn Vật lí 11 hiện nay:\n").font.bold = True
    p_q1.add_run("(Rất áp lực, khô khan)  [ 1 ]     [ 2 ]     [ 3 ]     [ 4 ]     [ 5 ]  (Rất hứng thú & Yêu thích)")

    p_q2 = doc.add_paragraph()
    p_q2.add_run("Câu 2. Khi tiếp cận một kiến thức Vật lí mới trên lớp, cảm nhận phổ biến nhất của em là gì?\n").font.bold = True
    for opt in [
        "A. Thấy thú vị và dễ liên hệ với các hiện tượng thực tế đời sống.",
        "B. Thấy khá hay nhưng đôi khi bị 'ngợp' trước lượng công thức và định luật.",
        "C. Khá áp lực, cảm giác kiến thức trừu tượng và khó ghi nhớ lâu.",
        "D. Thường chỉ tập trung học thuộc công thức mẫu để giải bài chứ chưa thực sự hiểu rõ."
    ]:
        p_o = doc.add_paragraph()
        p_o.paragraph_format.left_indent = Inches(0.2)
        p_o.paragraph_format.space_after = Pt(1)
        p_o.add_run(f"(  ) {opt}")

    p_s2 = doc.add_paragraph()
    p_s2.paragraph_format.space_before = Pt(8)
    p_s2.add_run("II. TRẢI NGHIỆM VÀ NHỮNG RÀO CẢN TRONG CHUYÊN ĐỀ 'DAO ĐỘNG CƠ HỌC'").font.bold = True

    p_q3 = doc.add_paragraph()
    p_q3.add_run("Câu 3. Cách em tiếp thu và giải quyết bài tập Dao động cơ học hiện nay:\n").font.bold = True
    for opt in [
        "A. Hiểu rõ bản chất chuyển động trước, sau đó áp dụng công thức một cách tự nhiên.",
        "B. Cố gắng học thuộc các công thức giải nhanh và nhận dạng dạng bài mẫu để ráp số.",
        "C. Nắm được khái niệm nhưng khi gặp bài toán biến đổi hoặc kết hợp nhiều đại lượng thì bị bối rối.",
        "D. Vẫn còn cảm thấy mơ hồ, chưa hình dung rõ dao động điều hòa diễn ra như thế nào trong thực tế."
    ]:
        p_o = doc.add_paragraph()
        p_o.paragraph_format.left_indent = Inches(0.2)
        p_o.paragraph_format.space_after = Pt(1)
        p_o.add_run(f"(  ) {opt}")

    p_q4 = doc.add_paragraph()
    p_q4.paragraph_format.space_before = Pt(4)
    p_q4.add_run("Câu 4. Tự đánh giá mức độ tự tin / thuận lợi khi thực hiện các kỹ năng sau:\n").font.bold = True
    
    t1 = doc.add_table(rows=6, cols=6)
    t1.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(t1)
    col_w = [Inches(3.3), Inches(0.65), Inches(0.65), Inches(0.65), Inches(0.65), Inches(0.65)]
    h_labels = ["Kỹ năng", "1 - Rất\nkhó khăn", "2 - Khó\nkhăn", "3 - Tạm\nổn", "4 - Tự\ntin", "5 - Rất\ntự tin"]
    for i, h in enumerate(h_labels):
        c = t1.cell(0, i)
        c.width = col_w[i]
        set_cell_background(c, "F3F4F6")
        set_cell_margins(c, 60, 60, 40, 40)
        p = c.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(h)
        r.font.size = Pt(8.5)
        r.font.bold = True

    r_texts = [
        "1. Hình dung trạng thái chuyển động (vị trí, chiều v, hướng gia tốc a, lực kéo về) theo thời gian.",
        "2. Xác định và phân biệt pha dao động (ωt + φ), pha ban đầu φ, độ lệch pha giữa x, v, a.",
        "3. Đọc, khai thác thông số và phân tích các dạng đồ thị dao động (x-t, v-t, a-t).",
        "4. Phân tích sự chuyển hóa và bảo toàn năng lượng (Động năng, Thế năng, Cơ năng).",
        "5. Vận dụng mối liên hệ giữa dao động điều hòa và chuyển động tròn đều (Vòng tròn lượng giác)."
    ]
    for idx, txt in enumerate(r_texts):
        c_r = t1.cell(idx + 1, 0)
        c_r.width = col_w[0]
        set_cell_margins(c_r, 60, 60, 60, 60)
        p = c_r.paragraphs[0]
        r = p.add_run(txt)
        r.font.size = Pt(9)
        for c_idx in range(1, 6):
            cell = t1.cell(idx + 1, c_idx)
            cell.width = col_w[c_idx]
            p_c = cell.paragraphs[0]
            p_c.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p_c.add_run("(  )").font.size = Pt(8.5)

    p_q5 = doc.add_paragraph()
    p_q5.paragraph_format.space_before = Pt(6)
    p_q5.add_run("Câu 5. Đâu là những rào cản hoặc lỗi sai em thường xuyên gặp phải nhất? (Tích chọn):\n").font.bold = True
    for opt in [
        "Dễ nhầm lẫn dấu (+) và (-) của li độ, vận tốc, gia tốc tại các vị trí khác nhau.",
        "Lúng túng khi gặp bài toán liên quan đến đồ thị hoặc khai thác thời gian qua đồ thị.",
        "Khó hình dung trực quan chuyển động thực tế (con lắc lò xo, con lắc đơn) trong không gian.",
        "Quá nhiều công thức độc lập thời gian, tần số góc, chu kỳ... khiến em bị quá tải.",
        "Kỹ năng Toán học bổ trợ (hàm số lượng giác, đọc trục tọa độ đồ thị) còn chưa vững."
    ]:
        p_o = doc.add_paragraph()
        p_o.paragraph_format.left_indent = Inches(0.2)
        p_o.paragraph_format.space_after = Pt(1)
        p_o.add_run(f"[  ] {opt}")

    p_q6 = doc.add_paragraph()
    p_q6.add_run("Câu 6. Mức độ làm chủ và hiểu sâu kiến thức chương Dao động cơ học hiện tại:\n").font.bold = True
    p_q6.add_run("(Dưới 30% - Mơ hồ)  [ 1 ]     [ 2 ]     [ 3 ]     [ 4 ]     [ 5 ]  (Trên 85% - Nắm rất vững)")

    p_s3 = doc.add_paragraph()
    p_s3.paragraph_format.space_before = Pt(8)
    p_s3.add_run("III. THÓI QUEN HỌC TẬP & ĐỀ XUẤT ĐỔI MỚI GIỜ HỌC").font.bold = True

    p_q7 = doc.add_paragraph()
    p_q7.add_run("Câu 7. Khi gặp một bài tập hoặc đồ thị Vật lí lạ/khó, phản xạ thường gặp nhất của em là gì?\n").font.bold = True
    for opt in [
        "A. Tự vẽ hình/vòng tròn lượng giác, mở lại SGK hoặc vở ghi để suy ngẫm bản chất.",
        "B. Tra cứu ngay lời giải mẫu trên mạng, hỏi trợ lý AI hoặc các ứng dụng giải bài.",
        "C. Đánh dấu lại để hỏi trực tiếp bạn bè hoặc thầy cô ở buổi học tiếp theo.",
        "D. Tạm gác lại hoặc bỏ qua nếu thấy bài toán quá phức tạp."
    ]:
        p_o = doc.add_paragraph()
        p_o.paragraph_format.left_indent = Inches(0.2)
        p_o.paragraph_format.space_after = Pt(1)
        p_o.add_run(f"(  ) {opt}")

    p_q8 = doc.add_paragraph()
    p_q8.add_run("Câu 8. Theo em, giải pháp/công cụ nào dưới đây sẽ giúp em dễ hiểu bản chất hơn? (Chọn tối đa 3):\n").font.bold = True
    for opt in [
        "Sử dụng các thí nghiệm mô phỏng ảo trực quan (PhET, GeoGebra, video chuyển động chậm).",
        "Tăng cường các thí nghiệm thực hành trực tiếp tại lớp để tự tay đo đạc và quan sát.",
        "Thầy cô hướng dẫn chi tiết phương pháp tư duy bản chất và từng bước 'giải mã' đồ thị.",
        "Cung cấp sơ đồ tư duy (Mindmap) hoặc cẩm nang công thức cốt lõi cô đọng, dễ nhớ."
    ]:
        p_o = doc.add_paragraph()
        p_o.paragraph_format.left_indent = Inches(0.2)
        p_o.paragraph_format.space_after = Pt(1)
        p_o.add_run(f"[  ] {opt}")

    p_q9 = doc.add_paragraph()
    p_q9.add_run("Câu 9. Em có mong muốn, gợi ý gì gửi gắm đến thầy cô để giờ học Vật lí dễ hiểu hơn?\n").font.bold = True
    p_q9.add_run("....................................................................................................................................................................................\n....................................................................................................................................................................................").font.color.rgb = MUTED_COLOR

def build_combined_document():
    doc = docx.Document()
    PRIMARY_COLOR = RGBColor(26, 86, 219)
    TEXT_COLOR = RGBColor(31, 41, 55)
    MUTED_COLOR = RGBColor(107, 114, 128)

    for s in doc.sections:
        s.top_margin = Inches(0.75)
        s.bottom_margin = Inches(0.75)
        s.left_margin = Inches(0.85)
        s.right_margin = Inches(0.75)
        s.page_width = Inches(8.27)
        s.page_height = Inches(11.69)

    # =========================================================================
    # PHẦN 1: MẪU KHẢO SÁT SỐ 01 (TRƯỚC THỰC NGHIỆM)
    # =========================================================================
    from generate_all_surveys_docx import add_survey_1
    add_survey_1(doc, PRIMARY_COLOR, TEXT_COLOR, MUTED_COLOR)

    # NGẮT TRANG SANG MẪU SỐ 02
    doc.add_page_break()

    # =========================================================================
    # PHẦN 2: MẪU KHẢO SÁT SỐ 02 (SAU THỰC NGHIỆM - LỚP 11A4)
    # =========================================================================
    table_header2 = doc.add_table(rows=1, cols=2)
    table_header2.alignment = WD_TABLE_ALIGNMENT.CENTER
    table_header2.columns[0].width = Inches(4.3)
    table_header2.columns[1].width = Inches(2.3)
    
    c0 = table_header2.cell(0, 0)
    p0 = c0.paragraphs[0]
    p0.add_run("TRƯỜNG THPT LỘC AN\n").font.bold = True
    p0.add_run("DỰ ÁN NGHIÊN CỨU KHOA HỌC KỸ THUẬT").font.italic = True
    
    c1 = table_header2.cell(0, 1)
    p1 = c1.paragraphs[0]
    p1.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r1_1 = p1.add_run("MẪU KHẢO SÁT SỐ 02\n")
    r1_1.font.bold = True
    r1_1.font.color.rgb = PRIMARY_COLOR
    p1.add_run("(Sau thực nghiệm - Lớp 11A4)").font.size = Pt(9.5)

    p_div = doc.add_paragraph()
    p_div.paragraph_format.space_before = Pt(4)
    p_div.paragraph_format.space_after = Pt(10)
    r_div = p_div.add_run("―" * 55)
    r_div.font.color.rgb = RGBColor(209, 213, 219)
    p_div.alignment = WD_ALIGN_PARAGRAPH.CENTER

    p_title2 = doc.add_paragraph()
    p_title2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title2.paragraph_format.space_after = Pt(4)
    r_t2 = p_title2.add_run("PHIẾU KHẢO SÁT Ý KIẾN HỌC SINH SAU TRẢI NGHIỆM\n")
    r_t2.font.size = Pt(14)
    r_t2.font.bold = True
    r_t2.font.color.rgb = PRIMARY_COLOR
    r_s2 = p_title2.add_run("ĐÁNH GIÁ CẢM NHẬN VÀ HIỆU QUẢ HỌC TẬP VỚI HỆ THỐNG LC EDU\n")
    r_s2.font.size = Pt(12)
    r_s2.font.bold = True
    p_title2.add_run("Chuyên đề: Dao động cơ học (Vật lí 11 - GDPT 2018) | Lớp: 11A4").font.italic = True

    p_intro2 = doc.add_paragraph()
    p_intro2.paragraph_format.space_after = Pt(8)
    r_in2 = p_intro2.add_run(
        "Chào tất cả các bạn lớp 11A4 chúng mình! Nhóm chúng mình thực hiện phiếu khảo sát này nhằm lắng nghe "
        "những cảm nhận, trải nghiệm thực tế và đánh giá chân thành của các bạn sau thời gian lớp mình cùng học "
        "và ôn tập chuyên đề Dao động cơ học kết hợp với hệ thống LC Edu (Phòng thí nghiệm ảo và Quiz thi đấu trên tivi). "
        "Khảo sát hoàn toàn ẨN DANH, mọi câu trả lời của các bạn sẽ là dữ liệu quý báu giúp hoàn thiện đề tài KHKT! Cảm ơn các bạn!"
    )
    r_in2.font.size = Pt(10)
    r_in2.font.italic = True

    # Section 1 BM2
    p_s1_2 = doc.add_paragraph()
    p_s1_2.paragraph_format.space_before = Pt(8)
    r_s1_2 = p_s1_2.add_run("I. TRẢI NGHIỆM CÁC TÍNH NĂNG CỐT LÕI CỦA LC EDU TRÊN LỚP VÀ TỰ HỌC")
    r_s1_2.font.bold = True
    r_s1_2.font.color.rgb = PRIMARY_COLOR

    # Ảnh 1
    screenshot_1 = "public/screenshots/hinh_4_1_con_lac_lo_xo_ngang.png"
    if os.path.exists(screenshot_1):
        doc.add_picture(screenshot_1, width=Inches(5.6))
        p_cap1 = doc.add_paragraph()
        p_cap1.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_cap1.paragraph_format.space_after = Pt(6)
        r_c1 = p_cap1.add_run("Hình 1. Giao diện Phòng thí nghiệm ảo Vật lí LC Edu (Mô hình 3 trong 1)")
        r_c1.font.size = Pt(9)
        r_c1.font.italic = True

    # Câu 1
    p_q1_2 = doc.add_paragraph()
    p_q1_2.add_run("Câu 1 (*). Bạn thường dùng thiết bị nào nhất khi tự học hoặc truy cập hệ thống LC Edu?\n").font.bold = True
    for opt in [
        "A. Điện thoại thông minh (Smartphone).",
        "B. Máy tính để bàn / Laptop cá nhân.",
        "C. Máy tính bảng (Tablet).",
        "D. Chủ yếu theo dõi trên màn hình tivi và máy chiếu tại lớp học."
    ]:
        p_o = doc.add_paragraph()
        p_o.paragraph_format.left_indent = Inches(0.2)
        p_o.paragraph_format.space_after = Pt(1)
        p_o.add_run(f"(  ) {opt}").font.size = Pt(10)

    # Câu 2: Likert table
    p_q2_2 = doc.add_paragraph()
    p_q2_2.paragraph_format.space_before = Pt(6)
    p_q2_2.add_run("Câu 2 (*). Đánh giá mức độ đồng ý về các tính năng trong PHÒNG THÍ NGHIỆM VẬT LÍ LC Edu:\n").font.bold = True
    
    t_q2_2 = doc.add_table(rows=6, cols=6)
    t_q2_2.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(t_q2_2)
    col_widths = [Inches(3.3), Inches(0.65), Inches(0.65), Inches(0.65), Inches(0.65), Inches(0.65)]
    headers_likert = ["Nội dung đánh giá", "1\nHoàn toàn\nkhông đồng ý", "2\nKhông\nđồng ý", "3\nBình\nthường", "4\nĐồng ý", "5\nRất\nđồng ý"]
    for i, h in enumerate(headers_likert):
        c = t_q2_2.cell(0, i)
        c.width = col_widths[i]
        set_cell_background(c, "EBF5FF")
        set_cell_margins(c, 60, 60, 40, 40)
        p = c.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(h)
        r.font.size = Pt(8.5)
        r.font.bold = True

    rows_q2_2 = [
        "1. Giao diện '3 trong 1' đồng bộ thời gian thực (vật chuyển động, vòng tròn pha, đồ thị) giúp mình hiểu sâu mối liên hệ giữa các đại lượng.",
        "2. Việc nhìn thấy trực tiếp các vector vận tốc (v), gia tốc (a) và lực kéo về (F) đổi chiều giúp mình không còn bị nhầm lẫn dấu âm/dương.",
        "3. Việc tự do chỉnh thông số (m, k, l, g, biên độ A) giúp mình thấy ngay chu kỳ T và đồ thị thay đổi ra sao mà không phải học vẹt công thức.",
        "4. Đồ thị năng lượng chạy trực tiếp giúp mình hiểu rõ vì sao động năng và thế năng biến thiên với chu kỳ T/2.",
        "5. Khả năng tự mô phỏng bài tập trên web giúp mình tự kiểm chứng và tin tưởng hơn vào kết quả bài làm của bản thân."
    ]
    for idx, text in enumerate(rows_q2_2):
        c_r = t_q2_2.cell(idx + 1, 0)
        c_r.width = col_widths[0]
        set_cell_margins(c_r, 60, 60, 60, 60)
        p = c_r.paragraphs[0]
        r = p.add_run(text)
        r.font.size = Pt(9)
        for c_idx in range(1, 6):
            cell = t_q2_2.cell(idx + 1, c_idx)
            cell.width = col_widths[c_idx]
            p_c = cell.paragraphs[0]
            p_c.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p_c.add_run("(  )").font.size = Pt(8.5)

    # Khung ảnh 2
    t_box2 = doc.add_table(rows=1, cols=1)
    t_box2.alignment = WD_TABLE_ALIGNMENT.CENTER
    c2 = t_box2.cell(0, 0)
    c2.width = Inches(6.5)
    set_cell_background(c2, "F3F4F6")
    set_cell_margins(c2, 100, 100, 140, 140)
    p_b2 = c2.paragraphs[0]
    p_b2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_b2.add_run("📸 [VỊ TRÍ CHÈN ẢNH 2: Hoạt động làm Quiz tập trung trên tivi lớp 11A4]\n").font.bold = True
    p_b2.add_run("(Chèn ảnh chụp thực tế cả lớp 11A4 tham gia thi đấu Quiz và theo dõi bảng xếp hạng trên màn hình tivi)").font.italic = True

    # Câu 3: Quiz tivi
    p_q3_2 = doc.add_paragraph()
    p_q3_2.paragraph_format.space_before = Pt(6)
    p_q3_2.add_run("Câu 3 (*). Cảm nhận của bạn về hoạt động THI ĐẤU QUIZ TẬP TRUNG trên màn hình tivi của LC Edu:\n").font.bold = True
    
    t_q3_2 = doc.add_table(rows=5, cols=6)
    t_q3_2.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(t_q3_2)
    for i, h in enumerate(headers_likert):
        c = t_q3_2.cell(0, i)
        c.width = col_widths[i]
        set_cell_background(c, "EBF5FF")
        set_cell_margins(c, 60, 60, 40, 40)
        p = c.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(h)
        r.font.size = Pt(8.5)
        r.font.bold = True

    rows_q3_2 = [
        "1. Bảng xếp hạng trực tiếp (Leaderboard) trên tivi tạo không khí thi đua rất hào hứng, sôi nổi trong giờ học.",
        "2. Việc bấm giờ trả lời câu hỏi giúp mình rèn phản xạ nhanh và tập trung cao độ hơn.",
        "3. Thầy cô giải thích và chữa bài ngay sau từng câu giúp mình nhớ lâu và nhận ra lỗi sai lập tức.",
        "4. Hoạt động Quiz giúp mình nắm chắc các câu hỏi bản chất lý thuyết và kỹ năng đọc đồ thị cơ bản."
    ]
    for idx, text in enumerate(rows_q3_2):
        c_r = t_q3_2.cell(idx + 1, 0)
        c_r.width = col_widths[0]
        set_cell_margins(c_r, 60, 60, 60, 60)
        p = c_r.paragraphs[0]
        r = p.add_run(text)
        r.font.size = Pt(9)
        for c_idx in range(1, 6):
            cell = t_q3_2.cell(idx + 1, c_idx)
            cell.width = col_widths[c_idx]
            p_c = cell.paragraphs[0]
            p_c.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p_c.add_run("(  )").font.size = Pt(8.5)

    # Câu 4
    p_q4_2 = doc.add_paragraph()
    p_q4_2.paragraph_format.space_before = Pt(6)
    p_q4_2.add_run("Câu 4 (*). Điểm mà bạn cảm thấy ấn tượng và thích thú nhất ở hệ thống LC Edu là gì? (Tích chọn):\n").font.bold = True
    for opt in [
        "Giao diện phòng thí nghiệm ảo mượt mà, chuyển động chân thực, dễ thao tác.",
        "Vòng tròn lượng giác liên kết trực tiếp với đồ thị dao động theo thời gian thực.",
        "Không khí thi đấu đối kháng, tính điểm và leo hạng kịch tính khi làm Quiz trên tivi.",
        "Truy cập web nhanh chóng, mượt mà trên điện thoại/máy tính mà không cần cài đặt phần mềm.",
        "Tự do chỉnh thông số để thử nghiệm các trường hợp bài toán lạ/khó.",
        "Khác: ....................................................................................................................................."
    ]:
        p_o = doc.add_paragraph()
        p_o.paragraph_format.left_indent = Inches(0.2)
        p_o.paragraph_format.space_after = Pt(1)
        p_o.add_run(f"[  ] {opt}").font.size = Pt(9.5)

    # Section 2 BM2
    p_s2_2 = doc.add_paragraph()
    p_s2_2.paragraph_format.space_before = Pt(8)
    r_s2_2 = p_s2_2.add_run("II. MỨC ĐỘ HIỂU BẢN CHẤT VÀ SỰ TIẾN BỘ TRONG GIẢI BÀI TẬP")
    r_s2_2.font.bold = True
    r_s2_2.font.color.rgb = PRIMARY_COLOR

    p_q5_2 = doc.add_paragraph()
    p_q5_2.add_run("Câu 5 (*). So với cách học truyền thống, việc học cùng LC Edu mang lại bước tiến lớn nhất nào?\n").font.bold = True
    for opt in [
        "A. Giúp mình 'nhìn thấy' và hình dung được chuyển động, hiểu rõ bản chất trước khi áp dụng công thức.",
        "B. Giúp mình không còn sợ các bài toán đọc đồ thị li độ - thời gian và đồ thị năng lượng.",
        "C. Tạo cảm giác học tập thoải mái, giảm bớt áp lực ghi nhớ máy móc các công thức phức tạp.",
        "D. Chưa thấy có sự khác biệt rõ rệt so với cách học truyền thống trước đây."
    ]:
        p_o = doc.add_paragraph()
        p_o.paragraph_format.left_indent = Inches(0.2)
        p_o.paragraph_format.space_after = Pt(1)
        p_o.add_run(f"(  ) {opt}").font.size = Pt(9.5)

    p_q6_2 = doc.add_paragraph()
    p_q6_2.paragraph_format.space_before = Pt(6)
    p_q6_2.add_run("Câu 6 (*). Đánh giá mức độ tiến bộ của bản thân ở các kỹ năng sau:\n").font.bold = True
    
    headers_q6 = ["Kỹ năng", "1 - Không\ncải thiện", "2 - Cải\nthiện ít", "3 - Cải\nthiện khá", "4 - Cải thiện\nrõ rệt", "5 - Rất\nvượt bậc"]
    t_q6_2 = doc.add_table(rows=5, cols=6)
    t_q6_2.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(t_q6_2)
    for i, h in enumerate(headers_q6):
        c = t_q6_2.cell(0, i)
        c.width = col_widths[i]
        set_cell_background(c, "EBF5FF")
        set_cell_margins(c, 60, 60, 40, 40)
        p = c.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(h)
        r.font.size = Pt(8.5)
        r.font.bold = True

    rows_q6_2 = [
        "1. Kỹ năng đọc, phân tích các thông số và thời điểm trên đồ thị dao động (x-t, v-t, a-t).",
        "2. Kỹ năng xác định pha dao động, pha ban đầu và độ lệch pha trên vòng tròn lượng giác.",
        "3. Kỹ năng phân biệt vị trí cực đại, cực tiểu và sự chuyển hóa giữa Động năng - Thế năng.",
        "4. Kỹ năng tư duy logic và tự tìm ra hướng giải khi đối mặt với một bài tập Vật lí mới."
    ]
    for idx, text in enumerate(rows_q6_2):
        c_r = t_q6_2.cell(idx + 1, 0)
        c_r.width = col_widths[0]
        set_cell_margins(c_r, 60, 60, 60, 60)
        p = c_r.paragraphs[0]
        r = p.add_run(text)
        r.font.size = Pt(9)
        for c_idx in range(1, 6):
            cell = t_q6_2.cell(idx + 1, c_idx)
            cell.width = col_widths[c_idx]
            p_c = cell.paragraphs[0]
            p_c.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p_c.add_run("(  )").font.size = Pt(8.5)

    p_q7_2 = doc.add_paragraph()
    p_q7_2.add_run("Câu 7 (*). Mức độ tự tin khi làm bài kiểm tra chuyên đề Dao động cơ học hiện nay:\n").font.bold = True
    p_q7_2.add_run("(Khá lo lắng)  [ 1 ]        [ 2 ]        [ 3 ]        [ 4 ]        [ 5 ]  (Rất tự tin, làm chủ tốt)").font.size = Pt(10)

    # Section 3 BM2
    p_s3_2 = doc.add_paragraph()
    p_s3_2.paragraph_format.space_before = Pt(8)
    r_s3_2 = p_s3_2.add_run("III. ĐÁNH GIÁ MỨC ĐỘ HỨNG THÚ VÀ GÓP Ý PHÁT TRIỂN HỆ THỐNG")
    r_s3_2.font.bold = True
    r_s3_2.font.color.rgb = PRIMARY_COLOR

    p_q8_2 = doc.add_paragraph()
    p_q8_2.add_run("Câu 8 (*). Đánh giá tổng quát về mức độ hứng thú đối với môn Vật lí sau khi học với LC Edu:\n").font.bold = True
    for opt in [
        "A. Rất hứng thú và say mê, luôn mong chờ đến các tiết học có ứng dụng LC Edu.",
        "B. Hứng thú, cảm thấy giờ học sinh động và tiếp thu bài nhẹ nhàng hơn trước.",
        "C. Bình thường, mức độ hứng thú tương đương các môn học khác.",
        "D. Thấy chưa quen hoặc không tạo ra nhiều hứng thú."
    ]:
        p_o = doc.add_paragraph()
        p_o.paragraph_format.left_indent = Inches(0.2)
        p_o.paragraph_format.space_after = Pt(1)
        p_o.add_run(f"(  ) {opt}").font.size = Pt(9.5)

    p_q9_2 = doc.add_paragraph()
    p_q9_2.paragraph_format.space_before = Pt(4)
    p_q9_2.add_run("Câu 9 (*). Bạn mong muốn LC Edu tiếp tục phát triển thêm những tính năng/chuyên đề nào? (Tích chọn):\n").font.bold = True
    for opt in [
        "Mở rộng phòng thí nghiệm ảo sang chuyên đề Sóng cơ và Sóng âm (giao thoa sóng, sóng dừng).",
        "Mô phỏng các hiện tượng Dao động tắt dần, Dao động cưỡng bức và Cộng hưởng cơ học.",
        "Bổ sung thêm nhiều bộ câu hỏi Quiz thi đấu trực tiếp theo từng bài học SGK mới.",
        "Tích hợp Trợ lý AI (LC AI Studio) để giải đáp thắc mắc và gợi ý phương pháp giải theo thời gian thực."
    ]:
        p_o = doc.add_paragraph()
        p_o.paragraph_format.left_indent = Inches(0.2)
        p_o.paragraph_format.space_after = Pt(1)
        p_o.add_run(f"[  ] {opt}").font.size = Pt(9.5)

    p_q10_2 = doc.add_paragraph()
    p_q10_2.add_run("Câu 10 (*). Bạn có nhận xét hoặc lời góp ý nào gửi gắm đến nhóm nghiên cứu để nâng cấp LC Edu?\n").font.bold = True
    p_q10_2.add_run("....................................................................................................................................................................................\n....................................................................................................................................................................................").font.color.rgb = MUTED_COLOR

    output_path = "Bo_Phieu_Khao_Sat_KHKT_LC_Edu_Hoan_Chinh.docx"
    doc.save(output_path)
    print(f"Luu thanh cong ca 2 bieu mau vao: {output_path}")

if __name__ == "__main__":
    build_combined_document()

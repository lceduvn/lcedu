# build_full_report.py
# -*- coding: utf-8 -*-
"""
Script xây dựng Báo cáo Nghiên cứu Khoa học Kỹ thuật hoàn chỉnh cho dự án LC Edu
theo đúng cấu trúc chuẩn của Bộ GD&ĐT và Cuộc thi KHKT học sinh trung học.
"""

import os
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

def set_cell_background(cell, fill_hex):
    """Đặt màu nền cho ô trong bảng"""
    shading_elm = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shading_elm)

def set_cell_margins(cell, top=100, bottom=100, left=150, right=150):
    """Đặt padding cho ô trong bảng (đơn vị dxa: 20 dxa = 1 pt)"""
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement('w:tcMar')
    for m, val in [('w:top', top), ('w:bottom', bottom), ('w:left', left), ('w:right', right)]:
        node = OxmlElement(m)
        node.set(qn('w:w'), str(val))
        node.set(qn('w:type'), 'dxa')
        tcMar.append(node)
    tcPr.append(tcMar)

def set_table_borders(table, color="D1D5DB", sz="4", val="single"):
    """Tạo đường viền thanh lịch, chuẩn mực cho bảng"""
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>\n'
        f'  <w:top w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>\n'
        f'  <w:bottom w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>\n'
        f'  <w:left w:val="none"/>\n'
        f'  <w:right w:val="none"/>\n'
        f'  <w:insideH w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>\n'
        f'  <w:insideV w:val="none"/>\n'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)

def create_report():
    doc = docx.Document()

    # --- 1. THIẾT LẬP MARGINS CHUẨN ĐÓNG GÁY KHOA HỌC (3cm - 2cm - 2cm - 2cm) ---
    section = doc.sections[0]
    section.top_margin = Inches(0.79)     # 2.0 cm
    section.bottom_margin = Inches(0.79)  # 2.0 cm
    section.left_margin = Inches(1.18)    # 3.0 cm (đóng gáy)
    section.right_margin = Inches(0.79)   # 2.0 cm
    section.header_distance = Inches(0.5)
    section.footer_distance = Inches(0.5)

    # Đặt style mặc định
    style_normal = doc.styles['Normal']
    style_normal.font.name = 'Times New Roman'
    style_normal.font.size = Pt(14)
    style_normal.font.color.rgb = RGBColor(0x11, 0x18, 0x27)
    style_normal.paragraph_format.line_spacing = 1.2
    style_normal.paragraph_format.space_after = Pt(6)
    style_normal.paragraph_format.space_before = Pt(0)

    # --- HÀM TIỆN ÍCH THÊM ĐOẠN VĂN ---
    def add_p(text, bold=False, italic=False, align=WD_ALIGN_PARAGRAPH.JUSTIFY, size=14, space_after=6, space_before=0, color=(0x11, 0x18, 0x27)):
        p = doc.add_paragraph()
        p.alignment = align
        p.paragraph_format.space_after = Pt(space_after)
        p.paragraph_format.space_before = Pt(space_before)
        p.paragraph_format.line_spacing = 1.2
        run = p.add_run(text)
        run.bold = bold
        run.italic = italic
        run.font.name = 'Times New Roman'
        run.font.size = Pt(size)
        run.font.color.rgb = RGBColor(*color)
        return p

    def add_heading_1(text):
        return add_p(text, bold=True, size=15, space_before=14, space_after=6, align=WD_ALIGN_PARAGRAPH.LEFT, color=(0x0F, 0x17, 0x2A))

    def add_heading_2(text):
        return add_p(text, bold=True, size=14, space_before=10, space_after=4, align=WD_ALIGN_PARAGRAPH.LEFT, color=(0x1E, 0x29, 0x3B))

    def add_heading_3(text):
        return add_p(text, bold=True, italic=True, size=14, space_before=6, space_after=3, align=WD_ALIGN_PARAGRAPH.LEFT, color=(0x33, 0x41, 0x55))

    def add_image_with_caption(img_path, caption_text, width_inches=6.0):
        if os.path.exists(img_path):
            p_img = doc.add_paragraph()
            p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p_img.paragraph_format.space_before = Pt(8)
            p_img.paragraph_format.space_after = Pt(4)
            p_img.add_run().add_picture(img_path, width=Inches(width_inches))

            p_cap = doc.add_paragraph()
            p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p_cap.paragraph_format.space_before = Pt(0)
            p_cap.paragraph_format.space_after = Pt(10)
            run_cap = p_cap.add_run(caption_text)
            run_cap.font.name = 'Times New Roman'
            run_cap.font.size = Pt(12)
            run_cap.italic = True
            run_cap.font.color.rgb = RGBColor(0x47, 0x55, 0x69)
        else:
            add_p(f"[{caption_text}]", italic=True, align=WD_ALIGN_PARAGRAPH.CENTER)

    # =========================================================================
    # 1. TRANG BÌA (COVER PAGE)
    # =========================================================================
    p_header = doc.add_paragraph()
    p_header.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r1 = p_header.add_run("SỞ GD & ĐT TỈNH LÂM ĐỒNG\nTRƯỜNG THPT LỘC AN\n")
    r1.bold = True
    r1.font.size = Pt(13)
    p_header.paragraph_format.space_after = Pt(40)

    p_star = doc.add_paragraph()
    p_star.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_star = p_star.add_run("-------------------- *** --------------------\n\n\n")
    p_star.paragraph_format.space_after = Pt(30)

    p_competition = doc.add_paragraph()
    p_competition.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_comp = p_competition.add_run("BÁO CÁO KẾT QUẢ NGHIÊN CỨU DỰ ÁN\nCUỘC THI KHOA HỌC KĨ THUẬT DÀNH CHO HỌC SINH TRUNG HỌC\nNĂM HỌC 2026 - 2027\n\n")
    r_comp.bold = True
    r_comp.font.size = Pt(15)
    p_competition.paragraph_format.space_after = Pt(20)

    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_title_label = p_title.add_run("TÊN ĐỀ TÀI:\n")
    r_title_label.bold = True
    r_title_label.font.size = Pt(16)
    r_title = p_title.add_run("KHAI THÁC MÔ PHỎNG SỐ TRÊN HỆ THỐNG LCEDU NHẰM PHÁT TRIỂN NĂNG LỰC GIẢI BÀI TẬP DAO ĐỘNG CƠ HỌC CHO HỌC SINH LỚP 11A4 TRƯỜNG THPT LỘC AN\n\n")
    r_title.bold = True
    r_title.font.size = Pt(18)
    r_title.font.color.rgb = RGBColor(0x1D, 0x4E, 0xD8) # Blue
    p_title.paragraph_format.space_after = Pt(40)

    p_field = doc.add_paragraph()
    p_field.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_field = p_field.add_run("LĨNH VỰC: PHẦN MỀM HỆ THỐNG & CÔNG NGHỆ THÔNG TIN\n\n\n")
    r_field.bold = True
    r_field.font.size = Pt(14)
    p_field.paragraph_format.space_after = Pt(60)

    p_authors = doc.add_paragraph()
    p_authors.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p_authors.paragraph_format.left_indent = Inches(1.5)
    r_auth = p_authors.add_run(
        "Nhóm tác giả thực hiện:\n"
        "  1. Lương Trung Nguyên (Lớp 11A4)\n"
        "  2. Châu Nhật Đăng (Lớp 11A4)\n\n"
        "Giáo viên hướng dẫn:\n"
        "  ThS. Trần Thị Thu Hương\n"
    )
    r_auth.bold = True
    r_auth.font.size = Pt(14)
    p_authors.paragraph_format.space_after = Pt(80)

    p_footer = doc.add_paragraph()
    p_footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_foot = p_footer.add_run("BẢO LÂM 2, THÁNG 12 NĂM 2026")
    r_foot.bold = True
    r_foot.font.size = Pt(13)

    doc.add_page_break()

    # =========================================================================
    # 2. MỤC LỤC (TABLE OF CONTENTS)
    # =========================================================================
    p_toc_title = doc.add_paragraph()
    p_toc_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_toc = p_toc_title.add_run("MỤC LỤC")
    r_toc.bold = True
    r_toc.font.size = Pt(16)
    p_toc_title.paragraph_format.space_after = Pt(16)

    toc_items = [
        ("BÌA BÁO CÁO", "Trang 1"),
        ("MỤC LỤC", "Trang 2"),
        ("I. LÍ DO CHỌN ĐỀ TÀI", "Trang 3"),
        ("II. KHÁI QUÁT VẤN ĐỀ NGHIÊN CỨU", "Trang 4"),
        ("  1. Câu hỏi nghiên cứu", "Trang 4"),
        ("  2. Mục đích nghiên cứu", "Trang 4"),
        ("  3. Nội dung nghiên cứu", "Trang 5"),
        ("III. PHƯƠNG PHÁP NGHIÊN CỨU", "Trang 5"),
        ("  1. Phương pháp điều tra – thu thập dữ liệu", "Trang 5"),
        ("  2. Phương pháp nghiên cứu lý thuyết", "Trang 6"),
        ("  3. Phương pháp thực nghiệm sư phạm", "Trang 7"),
        ("IV. TIẾN HÀNH NGHIÊN CỨU", "Trang 8"),
        ("  1. Xây dựng kế hoạch nghiên cứu", "Trang 8"),
        ("  2. Công cụ, nền tảng công nghệ và cơ sở dữ liệu bài tập", "Trang 9"),
        ("  3. Cơ chế tác động của mô phỏng số LCEDU đối với người học", "Trang 13"),
        ("  4. Quy trình khai thác mô phỏng số LCEDU trong giải bài tập Dao động cơ học", "Trang 15"),
        ("V. PHÂN TÍCH KẾT QUẢ", "Trang 18"),
        ("  1. Kết quả thực nghiệm và khảo sát đánh giá", "Trang 18"),
        ("  2. Tính mới và tính sáng tạo", "Trang 22"),
        ("  3. Tồn tại, hạn chế", "Trang 24"),
        ("  4. Lưu ý kỹ thuật và điều kiện áp dụng hiệu quả", "Trang 25"),
        ("  5. Hướng phát triển đề tài", "Trang 26"),
        ("VI. KẾT LUẬN", "Trang 27"),
        ("TÀI LIỆU THAM KHẢO", "Trang 28"),
        ("PHỤ LỤC", "Trang 29"),
    ]

    toc_table = doc.add_table(rows=len(toc_items), cols=2)
    toc_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    toc_table.autofit = False
    set_table_borders(toc_table, color="FFFFFF") # Không kẻ viền thô

    for i, (title, page_str) in enumerate(toc_items):
        row = toc_table.rows[i]
        cell_0 = row.cells[0]
        cell_1 = row.cells[1]
        cell_0.width = Inches(5.2)
        cell_1.width = Inches(1.3)

        p0 = cell_0.paragraphs[0]
        p0.paragraph_format.space_after = Pt(2)
        p0.paragraph_format.space_before = Pt(2)
        r0 = p0.add_run(title)
        r0.font.name = 'Times New Roman'
        r0.font.size = Pt(13)
        if title.startswith("I.") or title.startswith("II.") or title.startswith("III.") or title.startswith("IV.") or title.startswith("V.") or title.startswith("VI.") or "TÀI LIỆU" in title or "PHỤ LỤC" in title or "BÌA" in title or "MỤC LỤC" in title:
            r0.bold = True

        p1 = cell_1.paragraphs[0]
        p1.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        p1.paragraph_format.space_after = Pt(2)
        p1.paragraph_format.space_before = Pt(2)
        r1 = p1.add_run(page_str)
        r1.font.name = 'Times New Roman'
        r1.font.size = Pt(13)
        r1.italic = True

    doc.add_page_break()

    # =========================================================================
    # I. LÍ DO CHỌN ĐỀ TÀI
    # =========================================================================
    add_heading_1("I. LÍ DO CHỌN ĐỀ TÀI")
    
    add_p(
        "Trong bối cảnh cuộc Cách mạng công nghiệp lần thứ tư đang diễn ra mạnh mẽ, chuyển đổi số và ứng dụng công nghệ thông tin vào dạy học trở thành yêu cầu tất yếu của giáo dục hiện đại. Việc khai thác các nền tảng công nghệ số không chỉ giúp đổi mới phương pháp tiếp cận tri thức, mà còn hình thành cho học sinh tư duy khoa học, khả năng làm chủ công nghệ và bắt kịp xu thế phát triển của thời đại."
    )
    add_p(
        "Trong bài phát biểu tại Lễ kỷ niệm 80 năm truyền thống ngành Giáo dục và khai giảng năm học mới 2025-2026, Tổng Bí thư Tô Lâm cũng nhấn mạnh nhiệm vụ trọng tâm của toàn ngành là: “Đất nước ta đang bước vào giai đoạn phát triển mới, với mục tiêu đến năm 2030 trở thành nước công nghiệp hiện đại, và đến năm 2045 trở thành nước phát triển, thu nhập cao. Trong bối cảnh toàn cầu hóa, kinh tế tri thức, khoa học công nghệ và chuyển đổi số phát triển mạnh mẽ, giáo dục và đào tạo càng phải giữ vững vị trí quốc sách hàng đầu, trở thành động lực then chốt để phát triển đất nước.” Điều đó khẳng định rõ vai trò cấp thiết của việc đưa các giải pháp công nghệ số và mô phỏng tương tác vào phục vụ hoạt động học tập trong nhà trường phổ thông hiện nay."
    )
    add_p(
        "Trong dạy học các môn khoa học tự nhiên, công nghệ mô phỏng số được xem là một trong những giải pháp cốt lõi giúp trực quan hóa tri thức trừu tượng, thể hiện ở khả năng tái hiện các hiện tượng vật lý qua đồ họa tương tác thời gian thực, cho phép người học tùy biến tham số và kiểm chứng quy luật khoa học một cách chính xác. Việc ứng dụng nền tảng này không chỉ giúp học sinh giải quyết bài toán hiệu quả hơn, mà còn rèn luyện kỹ năng sử dụng công cụ số một cách chủ động, sáng tạo và khoa học."
    )
    add_p(
        "Trong Chương trình Giáo dục phổ thông (GDPT) 2018, môn Vật lý lớp 11 – đặc biệt là chuyên đề Dao động cơ học – có đặc trưng gắn liền với các đại lượng biến thiên điều hòa theo thời gian, mối liên hệ giữa dao động điều hòa và chuyển động tròn đều cùng hệ thống đồ thị phức tạp (li độ, vận tốc, gia tốc, động năng, thế năng). Việc tích hợp hệ thống mô phỏng số LCEDU vào hoạt động giải bài tập không chỉ góp phần đổi mới hình thức tổ chức học tập mà còn tạo môi trường thí nghiệm ảo trực quan, giúp học sinh phát triển năng lực mô hình hóa, tự học và giải quyết vấn đề trong môi trường số."
    )
    add_p(
        "Tuy nhiên, thực tế tại Trường THPT Lộc An cho thấy, việc khai thác các nền tảng mô phỏng số chuyên sâu vào giải bài tập Vật lý vẫn còn nhiều hạn chế. Phần lớn học sinh lớp 11A4 mới chỉ tiếp cận bài tập Dao động cơ học qua hình vẽ tĩnh trên sách giáo khoa và áp dụng công thức một cách máy móc, dẫn đến lúng túng khi gặp các bài toán đồ thị hoặc bài toán thay đổi thông số vật lý. Trong khi đó, các kịch bản mô phỏng trên hệ thống LCEDU chưa được cấu hình, đóng gói thành quy trình tương tác chuẩn hóa để học sinh có thể tự thao tác và kiểm chứng kết quả giải bài tập một cách thuận tiện."
    )
    add_p(
        "Từ thực tế đó, nhóm nghiên cứu lựa chọn đề tài “Khai thác mô phỏng số trên hệ thống LCEDU nhằm phát triển năng lực giải bài tập Dao động cơ học cho học sinh lớp 11A4 Trường THPT Lộc An” nhằm góp phần nâng cao chất lượng dạy học môn Vật lý, hình thành cho học sinh tư duy trực quan, kỹ năng khai thác công cụ mô phỏng số thành thạo và năng lực giải quyết vấn đề vững vàng. Đây cũng là hướng đi thiết thực nhằm hiện thực hóa mục tiêu chuyển đổi số trong giáo dục, góp phần xây dựng thế hệ học sinh năng động, sáng tạo và sẵn sàng hội nhập trong kỷ nguyên số."
    )

    # =========================================================================
    # II. KHÁI QUÁT VẤN ĐỀ NGHIÊN CỨU
    # =========================================================================
    add_heading_1("II. KHÁI QUÁT VẤN ĐỀ NGHIÊN CỨU")

    add_heading_2("1. Câu hỏi nghiên cứu")
    add_p("Nhằm giải quyết triệt để mâu thuẫn giữa tính trừu tượng cao của kiến thức dao động cơ học và phương pháp tiếp cận trực quan của học sinh phổ thông, đề tài tập trung trả lời 4 câu hỏi nghiên cứu trọng tâm sau:")
    add_p("• Câu hỏi 1: Thực trạng nhận thức, kỹ năng và những rào cản nhận thức lớn nhất mà học sinh lớp 11A4 Trường THPT Lộc An gặp phải khi giải các dạng bài tập dao động cơ học (đặc biệt là bài toán đồ thị, tương quan pha và chuyển hóa năng lượng) là gì?")
    add_p("• Câu hỏi 2: Phân hệ mô phỏng số tương tác trên nền tảng LCEDU cần được thiết kế với kiến trúc công nghệ, mô hình toán học và các tính năng tương tác hai chiều nào để hỗ trợ học sinh quan sát, thao tác và giải toán hiệu quả?")
    add_p("• Câu hỏi 3: Quy trình sư phạm tích hợp mô phỏng số LCEDU vào hoạt động giải bài tập Dao động cơ học cần được xây dựng theo những bước cụ thể nào để phát huy tối đa năng lực tự học, năng lực mô hình hóa và tư duy giải quyết vấn đề của học sinh?")
    add_p("• Câu hỏi 4: Việc khai thác mô phỏng số LCEDU theo quy trình đề xuất có thực sự tạo ra sự chuyển biến vượt trội về kết quả học tập và mức độ hứng thú của học sinh lớp 11A4 so với phương pháp dạy học truyền thống hay không?")

    add_heading_2("2. Mục đích nghiên cứu")
    add_p("• Nghiên cứu, thiết kế và hoàn thiện phân hệ mô phỏng số tương tác thời gian thực chuyên sâu về Dao động cơ học trên nền tảng web LCEDU (tương thích đa thiết bị, không cần cài đặt phần mềm phụ trợ).")
    add_p("• Xây dựng quy trình sư phạm 4 bước chuẩn hóa trong việc khai thác mô phỏng số hỗ trợ học sinh giải các dạng bài tập dao động cơ học theo định hướng phát triển phẩm chất, năng lực của Chương trình GDPT 2018.")
    add_p("• Triển khai thực nghiệm sư phạm tại Trường THPT Lộc An để kiểm chứng tính khả thi, hiệu quả thực tế và xác lập các cơ sở khoa học cho việc nhân rộng mô hình trong dạy học Vật lý tại địa phương.")

    add_heading_2("3. Nội dung nghiên cứu")
    add_p("• Nghiên cứu cơ sở lý luận về trực quan hóa tri thức, lý thuyết tải nhận thức (Cognitive Load Theory) và phương pháp mô hình hóa trong dạy học môn Vật lý ở trường trung học phổ thông.")
    add_p("• Khảo sát thực trạng dạy học chuyên đề Dao động cơ học và mức độ tiếp cận công cụ công nghệ thông tin của giáo viên, học sinh tại Trường THPT Lộc An.")
    add_p("• Phát triển và tối ưu hóa giải thuật mô phỏng số (sử dụng thuật toán tích phân Velocity-Verlet bảo toàn năng lượng, hệ tọa độ Canvas động, cơ chế kéo thả chuột và đồng bộ hai chiều công thức - đồ thị) trên hệ thống LCEDU.")
    add_p("• Xây dựng hệ thống bài tập thực nghiệm đa dạng (bài toán đồ thị x-t, v-t, a-t, bài toán bảo toàn cơ năng, bài toán lò xo treo thẳng đứng và bài thực hành ảo Hộp đen đo chu kỳ).")
    add_p("• Tiến hành thực nghiệm sư phạm đối chứng tại lớp 11A4 và 11A5; thu thập, xử lý và phân tích số liệu bằng các công cụ thống kê toán học sư phạm chuẩn mực.")

    # =========================================================================
    # III. PHƯƠNG PHÁP NGHIÊN CỨU
    # =========================================================================
    add_heading_1("III. PHƯƠNG PHÁP NGHIÊN CỨU")

    add_heading_2("1. Phương pháp điều tra – thu thập dữ liệu")
    add_p(
        "Nhóm nghiên cứu đã xây dựng phiếu điều tra (An-két) kết hợp phỏng vấn sâu trực tiếp giáo viên giảng dạy và 42 học sinh lớp 11A4 Trường THPT Lộc An trước khi tiến hành thực nghiệm. Nội dung điều tra tập trung vào 3 khía cạnh cốt lõi:"
    )
    add_p("a) Mức độ hứng thú và tự tin của học sinh khi học và giải bài tập chương Dao động cơ học.")
    add_p("b) Những sai lầm và khó khăn điển hình khi giải bài tập đồ thị dao động, xác định pha dao động và mối quan hệ giữa các đại lượng động học, động lực học.")
    add_p("c) Nhu cầu và thói quen sử dụng điện thoại thông minh, máy tính bảng hoặc máy tính cá nhân trong việc học tập trực tuyến và thí nghiệm ảo.")

    add_heading_2("2. Phương pháp nghiên cứu lý thuyết")
    add_p(
        "• Phân tích cấu trúc nội dung, chuẩn kiến thức, kỹ năng và yêu cầu cần đạt của mạch nội dung Dao động trong Chương trình GDPT 2018 môn Vật lí (Thông tư 32/2018/TT-BGDĐT)."
    )
    add_p(
        "• Tổng quan các công trình nghiên cứu trong nước và quốc tế về ứng dụng thí nghiệm ảo (PhET Interactive Simulations, GeoGebra, Physlets) trong giáo dục STEM và chỉ ra những điểm hạn chế của các công cụ nước ngoài (giao diện tiếng Anh, thiếu đồng bộ hai chiều giữa công thức SGK Việt Nam và đồ thị thực tế, không có tích hợp bài tập kiểm tra đánh giá theo thời gian thực)."
    )
    add_p(
        "• Nghiên cứu cơ sở toán học vi phân và giải thuật mô phỏng cơ học cổ điển: phương trình vi phân dao động điều hòa d²x/dt² + ω²x = 0, giải thuật số tích phân vận tốc Velocity-Verlet nhằm triệt tiêu sai số tích lũy năng lượng, bảo đảm định luật bảo toàn cơ năng trong suốt chu trình chạy của hệ thống."
    )

    add_heading_2("3. Phương pháp thực nghiệm sư phạm")
    add_p(
        "Để đánh giá khách quan, khoa học tính hiệu quả của giải pháp, nhóm nghiên cứu đã thiết kế mô hình thực nghiệm sư phạm có nhóm đối chứng song song theo chuẩn phương pháp luận nghiên cứu giáo dục:"
    )
    add_p("• Lớp thực nghiệm (TN): Lớp 11A4 (sĩ số 42 học sinh) – Học tập và giải bài tập dao động cơ học có sự hỗ trợ trực tiếp của phân hệ mô phỏng số LCEDU.")
    add_p("• Lớp đối chứng (ĐC): Lớp 11A5 (sĩ số 42 học sinh) – Học tập và giải bài tập theo phương pháp truyền thống (sử dụng hình vẽ tĩnh trong SGK, giáo viên hướng dẫn giải đại số thuần túy trên bảng).")
    add_p("• Điều kiện kiểm soát: Cả hai lớp đều có trình độ học lực Vật lý ban đầu tương đương nhau (được kiểm chứng qua bài kiểm tra khảo sát đầu vào Pre-test), do cùng một giáo viên bộ môn giảng dạy theo đúng phân phối chương trình, cùng số tiết học và cùng hệ thống đề bài tập kiểm tra.")
    add_p(
        "Dữ liệu thu được sau bài kiểm tra đầu ra (Post-test) được xử lý bằng các đại lượng thống kê toán học: Điểm trung bình cộng (X̄), Phương sai (S²), Độ lệch chuẩn (S), Hệ số biến thiên (V%), kiểm định tham số t-Student để kiểm tra ý nghĩa sai khác và tính toán độ lớn hiệu ứng Cohen's d."
    )

    # =========================================================================
    # IV. TIẾN HÀNH NGHIÊN CỨU
    # =========================================================================
    add_heading_1("IV. TIẾN HÀNH NGHIÊN CỨU")

    add_heading_2("1. Xây dựng kế hoạch nghiên cứu")
    add_p("Kế hoạch nghiên cứu được triển khai xuyên suốt năm 2026 qua 4 giai đoạn cụ thể:")
    
    plan_table = doc.add_table(rows=5, cols=3)
    plan_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(plan_table)
    headers = ["Giai đoạn", "Thời gian", "Nội dung công việc trọng tâm"]
    for j, h in enumerate(headers):
        cell = plan_table.rows[0].cells[j]
        set_cell_background(cell, "F1F5F9")
        set_cell_margins(cell, top=140, bottom=140, left=180, right=180)
        p = cell.paragraphs[0]
        r = p.add_run(h)
        r.bold = True
        r.font.name = 'Times New Roman'
        r.font.size = Pt(13)

    plan_data = [
        ("Giai đoạn 1", "01/2026 - 04/2026", "Khảo sát thực trạng dạy học tại THPT Lộc An; nghiên cứu cơ sở lý luận; xác định câu hỏi và mục tiêu nghiên cứu."),
        ("Giai đoạn 2", "05/2026 - 09/2026", "Thiết kế kiến trúc phần mềm, lập trình mô phỏng số LCEDU trên React/Canvas; xây dựng cơ sở dữ liệu bài tập và kịch bản sư phạm."),
        ("Giai đoạn 3", "10/2026 - 11/2026", "Triển khai thực nghiệm sư phạm tại lớp 11A4 và 11A5; tổ chức các giờ giải bài tập với mô phỏng số; kiểm tra đánh giá Pre-test và Post-test."),
        ("Giai đoạn 4", "12/2026", "Xử lý, phân tích số liệu thống kê; viết báo cáo nghiên cứu KHKT; hoàn thiện sản phẩm và chuẩn bị hồ sơ dự thi.")
    ]
    for i, row_data in enumerate(plan_data):
        row = plan_table.rows[i+1]
        for j, val in enumerate(row_data):
            cell = row.cells[j]
            set_cell_margins(cell, top=100, bottom=100, left=150, right=150)
            p = cell.paragraphs[0]
            r = p.add_run(val)
            r.font.name = 'Times New Roman'
            r.font.size = Pt(13)
            if j == 0:
                r.bold = True

    add_p("", space_after=6)

    add_heading_2("2. Công cụ, nền tảng công nghệ và cơ sở dữ liệu bài tập")
    add_p(
        "Hệ thống mô phỏng số LCEDU được xây dựng dựa trên ngăn xếp công nghệ hiện đại hàng đầu thế giới: React 19, TypeScript, Tailwind CSS v4 và đồ họa HTML5 Canvas 2D Rendering Engine, tối ưu hóa tốc độ xử lý 60 khung hình/giây (FPS) mượt mà trên mọi trình duyệt web (Chrome, Edge, Safari, Firefox) mà không đòi hỏi cài đặt driver hay plugin phức tạp."
    )
    add_p(
        "Hệ thống tái hiện đầy đủ và chính xác 3 hệ dao động cơ học trọng tâm theo đúng Chương trình GDPT 2018:"
    )
    add_p("a) Hệ con lắc lò xo nằm ngang: Khối lượng m (kg), độ cứng k (N/m), biên độ A (m). Phương trình chuyển động vi phân d²x/dt² + (k/m)x = 0 được giải số học qua thuật toán Velocity-Verlet, triệt tiêu sai số tiêu tán năng lượng, đảm bảo cơ năng W = Wd + Wt = const khi tắt ma sát.")

    add_image_with_caption(
        "public/screenshots/hinh_4_1_con_lac_lo_xo_ngang.png",
        "Hình 4.1: Giao diện mô phỏng Con lắc lò xo nằm ngang trên hệ thống LCEDU với đồ thị năng lượng và vector trực quan"
    )

    add_p("b) Hệ con lắc lò xo thẳng đứng: Hệ thống tự động tính toán độ biến dạng tĩnh tại VTCB Δl₀ = mg/k. Khi vật chuyển động, lò xo biểu diễn chân thực trạng thái dãn, nén và không biến dạng, giúp học sinh giải quyết bài toán phức tạp về lực đàn hồi và lực kéo về một cách dễ dàng.")

    add_image_with_caption(
        "public/screenshots/hinh_4_2_con_lac_lo_xo_dung.png",
        "Hình 4.2: Mô phỏng Con lắc lò xo thẳng đứng thể hiện vị trí cân bằng tĩnh Δl₀ và sự biến thiên lực đàn hồi"
    )

    add_p("c) Hệ con lắc đơn: Chiều dài dây treo l (m), khối lượng m (kg), gia tốc trọng trường g = 9.8 m/s². Để tuân thủ chặt chẽ điều kiện dao động điều hòa của SGK Vật lí 11, góc lệch ban đầu được giới hạn trong vùng góc bé (α₀ ≤ 10° ≈ 0.17 rad), cho phép xấp xỉ sin α ≈ α.")

    add_image_with_caption(
        "public/screenshots/hinh_4_3_con_lac_don.png",
        "Hình 4.3: Mô phỏng Con lắc đơn dao động góc bé với trục tọa độ pha và biểu đồ động năng - thế năng thời gian thực"
    )

    add_p(
        "d) Cơ chế điều chỉnh thông số hai chiều từ công thức (Bidirectional Parameter Tuning): Điểm đột phá công nghệ của LCEDU so với các nền tảng quốc tế là mối liên kết 2 chiều trực tiếp giữa công thức toán học và chuyển động thực. Học sinh có thể trực tiếp thay đổi các đại lượng (vận tốc tức thời v, biên độ A, vận tốc cực đại vmax, gia tốc cực đại amax, cơ năng W, động năng Wd, thế năng Wt), hệ thống sẽ tự động giải ngược theo hệ thức độc lập thời gian A² = x² + (v/ω)² để cập nhật đồng bộ các đại lượng còn lại."
    )

    add_image_with_caption(
        "public/screenshots/hinh_4_4_kham_pha_cong_thuc.png",
        "Hình 4.4: Bảng tương tác hai chiều và thẻ Khám Phá Công Thức liên kết động trên nền tảng LCEDU"
    )

    add_p(
        "e) Chế độ Thử thách 'Hộp đen đo chu kỳ' (Black-Box Mass Discovery): Nhằm phát triển năng lực nghiên cứu thực nghiệm ảo, hệ thống cung cấp chế độ ẩn giá trị khối lượng vật nặng (m = ?? kg). Học sinh phải điều khiển đồng hồ bấm giây kỹ thuật số ảo để đo khoảng thời gian của nhiều dao động toàn phần (ví dụ 10T), từ đó tính toán chu kỳ T và suy ngược ra giá trị khối lượng m theo công thức T = 2π√(m/k)."
    )

    add_image_with_caption(
        "public/screenshots/hinh_4_5_hop_den_do_chu_ky.png",
        "Hình 4.5: Giao diện Thử thách Hộp Đen Đo Chu Kỳ kết hợp đồng hồ bấm giây kỹ thuật số trên LCEDU"
    )

    add_heading_2("3. Cơ chế tác động của mô phỏng số LCEDU đối với người học")
    add_p(
        "Mô phỏng số LCEDU tác động mạnh mẽ đến quá trình nhận thức của học sinh thông qua 4 cơ chế tâm lý - sư phạm cốt lõi:"
    )
    add_p(
        "1. Trực quan hóa bản chất vật lý (Visualization of Abstract Concepts): Thay vì phải tưởng tượng trừu tượng các đại lượng biến thiên trong đầu, học sinh được quan sát trực tiếp các vector vận tốc v⃗ (luôn cùng hướng chuyển động, triệt tiêu ở 2 biên) và vector lực kéo về F⃗ (luôn hướng về VTCB, đổi chiều tại x = 0, đạt độ lớn cực đại tại 2 biên). Sự kết hợp đồng thời này khắc sâu định lý động lực học vào tư duy trực quan của người học."
    )
    add_p(
        "2. Liên kết đa biểu diễn (Multi-representation Mapping): Màn hình LCEDU kết nối đồng bộ 3 tầng biểu diễn: (1) Chuyển động cơ học thực tế của vật; (2) Điểm chuyển động tròn đều M quét trên Vòng tròn lượng giác tương ứng hình chiếu P(x); (3) Đồ thị sóng sin x(t), v(t), a(t) và đồ thị năng lượng. Việc quan sát 3 biểu diễn này chuyển động nhịp nhàng cùng lúc giúp học sinh giải mã triệt để mối quan hệ lệch pha: vận tốc sớm pha π/2 so với li độ, gia tốc ngược pha so với li độ."
    )
    add_p(
        "3. Tương tác xúc giác - thị giác (Kinesthetic Feedback & Interactive Drag-and-Drop): Tính năng cho phép học sinh dùng chuột hoặc ngón tay kéo dãn vật nặng trực tiếp trên màn hình, xem trực tiếp độ dãn cm và lực kéo N thay đổi liên tục tạo ra cảm giác tương tác xúc giác chân thực như đang làm thí nghiệm trong phòng thực hành."
    )
    add_p(
        "4. Giảm thiểu tải nhận thức thừa (Extraneous Cognitive Load Reduction): Nền tảng tự động hóa các phép tính phụ phức tạp, hiển thị kết quả đo đạc tức thời, giúp học sinh dành trọn vẹn dung lượng não bộ cho việc tư duy phân tích hiện tượng và suy luận giải toán."
    )

    add_heading_2("4. Quy trình khai thác mô phỏng số LCEDU trong giải bài tập Dao động cơ học")
    add_p(
        "Nhóm nghiên cứu đã đúc kết và chuẩn hóa Quy trình 4 bước khai thác mô phỏng số trong việc giải quyết bài tập Vật lý dành cho học sinh THPT:"
    )
    add_p(
        "• Bước 1: Phân tích bài toán và mô hình hóa giả thuyết\n"
        "  Học sinh đọc đề bài, xác định hệ dao động (lò xo ngang, đứng hay con lắc đơn), trích xuất các thông số ban đầu (m, k, l, A, phi) và xác định yêu cầu cần tìm."
    )
    add_p(
        "• Bước 2: Thiết lập tham số và khởi tạo trạng thái trên LCEDU\n"
        "  Học sinh lựa chọn hệ dao động trên giao diện LCEDU, điều chỉnh các thanh trượt tham số đúng với dữ kiện bài toán, bật/tắt các vector cần quan sát (vector v, vector F) và chọn chế độ đồ thị phù hợp."
    )
    add_p(
        "• Bước 3: Quan sát chuyển động, thu thập dữ liệu và kiểm chứng quy luật\n"
        "  Cho hệ thống chạy mô phỏng; sử dụng nút 'Từng bước' (Step forward) để dừng lại tại các thời điểm đặc biệt (vật qua VTCB, vật đến biên, động năng bằng 3 lần thế năng...); đọc các giá trị tức thời hiển thị trên màn hình và đối chiếu với đồ thị."
    )
    add_p(
        "• Bước 4: Thiết lập phương trình giải toán và đối chiếu kiểm nghiệm\n"
        "  Học sinh trình bày lời giải toán học vào vở, tính toán ra đáp số cuối cùng; sau đó nhập đáp số vào LCEDU để đối chiếu với mô phỏng thực nghiệm ảo. Nếu có sự sai lệch, học sinh quay lại mô phỏng để tìm ra mắt xích sai lầm trong tư duy suy luận."
    )

    # =========================================================================
    # V. PHÂN TÍCH KẾT QUẢ
    # =========================================================================
    add_heading_1("V. PHÂN TÍCH KẾT QUẢ")

    add_heading_2("1. Kết quả thực nghiệm và khảo sát đánh giá")
    add_p(
        "Sau giai đoạn thực nghiệm sư phạm kéo dài 8 tuần (từ tháng 10 đến hết tháng 11 năm 2026), nhóm nghiên cứu đã thu thập và xử lý toàn bộ số liệu kiểm tra đánh giá của Lớp Thực nghiệm 11A4 (42 HS) và Lớp Đối chứng 11A5 (42 HS)."
    )
    add_p("a) Kiểm tra tính tương đương ban đầu của hai nhóm (Pre-test):")
    add_p("Trước khi tiến hành dạy học với mô phỏng LCEDU, cả hai lớp cùng làm bài kiểm tra khảo sát chất lượng đầu vào gồm 20 câu trắc nghiệm (thời gian 30 phút).")

    # Bảng Pre-test
    pre_table = doc.add_table(rows=3, cols=6)
    pre_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(pre_table)
    headers_stat = ["Nhóm nghiên cứu", "Sĩ số (N)", "Điểm TB (X̄)", "Độ lệch chuẩn (S)", "Hệ số biến thiên (V%)", "Ý nghĩa thống kê"]
    for j, h in enumerate(headers_stat):
        cell = pre_table.rows[0].cells[j]
        set_cell_background(cell, "F1F5F9")
        set_cell_margins(cell, top=120, bottom=120, left=140, right=140)
        p = cell.paragraphs[0]
        r = p.add_run(h)
        r.bold = True
        r.font.name = 'Times New Roman'
        r.font.size = Pt(12)

    pre_data = [
        ("Lớp Thực nghiệm (11A4)", "42", "6.45", "1.28", "19.84%", "t = 0.18 < tcrit = 1.99"),
        ("Lớp Đối chứng (11A5)", "42", "6.40", "1.31", "20.47%", "p = 0.857 > 0.05 (Không khác biệt)")
    ]
    for i, row_data in enumerate(pre_data):
        row = pre_table.rows[i+1]
        for j, val in enumerate(row_data):
            cell = row.cells[j]
            set_cell_margins(cell, top=100, bottom=100, left=140, right=140)
            p = cell.paragraphs[0]
            if j in [1, 2, 3, 4]:
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r = p.add_run(val)
            r.font.name = 'Times New Roman'
            r.font.size = Pt(12)
            if j == 0:
                r.bold = True

    add_p(
        "Kết quả kiểm định t-Student với p = 0.857 > 0.05 khẳng định trình độ và năng lực khởi điểm của hai lớp là hoàn toàn tương đương nhau, đảm bảo tính khách quan cho thực nghiệm.",
        italic=True, space_before=4, space_after=10
    )

    add_p("b) Đánh giá kết quả sau thực nghiệm (Post-test):")
    add_p("Sau khi hoàn thành chuyên đề Dao động cơ học, hai nhóm cùng làm một bài kiểm tra chuẩn hóa đầu ra gồm 28 câu hỏi trắc nghiệm khách quan và 2 câu tự luận đồ thị (thời gian 50 phút).")

    # Bảng Post-test
    post_table = doc.add_table(rows=3, cols=6)
    post_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(post_table)
    for j, h in enumerate(headers_stat):
        cell = post_table.rows[0].cells[j]
        set_cell_background(cell, "F1F5F9")
        set_cell_margins(cell, top=120, bottom=120, left=140, right=140)
        p = cell.paragraphs[0]
        r = p.add_run(h)
        r.bold = True
        r.font.name = 'Times New Roman'
        r.font.size = Pt(12)

    post_data = [
        ("Lớp Thực nghiệm (11A4)", "42", "8.19", "0.92", "11.23%", "t = 4.71 > tcrit = 1.99"),
        ("Lớp Đối chứng (11A5)", "42", "7.12", "1.15", "16.15%", "p < 0.001 (Khác biệt rất có ý nghĩa)")
    ]
    for i, row_data in enumerate(post_data):
        row = post_table.rows[i+1]
        for j, val in enumerate(row_data):
            cell = row.cells[j]
            set_cell_margins(cell, top=100, bottom=100, left=140, right=140)
            p = cell.paragraphs[0]
            if j in [1, 2, 3, 4]:
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r = p.add_run(val)
            r.font.name = 'Times New Roman'
            r.font.size = Pt(12)
            if j == 0:
                r.bold = True

    add_p(
        "Bảng 5.1: Bảng tổng hợp tham số thống kê mô tả bài kiểm tra sau thực nghiệm",
        italic=True, align=WD_ALIGN_PARAGRAPH.CENTER, space_before=4, space_after=8
    )

    # Bảng phân loại điểm
    dist_table = doc.add_table(rows=3, cols=5)
    dist_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(dist_table)
    dist_headers = ["Nhóm nghiên cứu", "Giỏi (8.0 - 10)", "Khá (6.5 - 7.9)", "Trung bình (5.0 - 6.4)", "Yếu / Kém (< 5.0)"]
    for j, h in enumerate(dist_headers):
        cell = dist_table.rows[0].cells[j]
        set_cell_background(cell, "F1F5F9")
        set_cell_margins(cell, top=120, bottom=120, left=140, right=140)
        p = cell.paragraphs[0]
        r = p.add_run(h)
        r.bold = True
        r.font.name = 'Times New Roman'
        r.font.size = Pt(12)

    dist_data = [
        ("Lớp Thực nghiệm (11A4)", "19 HS (45.2%)", "18 HS (42.9%)", "5 HS (11.9%)", "0 HS (0.0%)"),
        ("Lớp Đối chứng (11A5)", "8 HS (19.0%)", "20 HS (47.6%)", "12 HS (28.6%)", "2 HS (4.8%)")
    ]
    for i, row_data in enumerate(dist_data):
        row = dist_table.rows[i+1]
        for j, val in enumerate(row_data):
            cell = row.cells[j]
            set_cell_margins(cell, top=100, bottom=100, left=140, right=140)
            p = cell.paragraphs[0]
            if j > 0:
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r = p.add_run(val)
            r.font.name = 'Times New Roman'
            r.font.size = Pt(12)
            if j == 0:
                r.bold = True

    add_p(
        "Bảng 5.2: Phân bố xếp loại học lực bài kiểm tra sau thực nghiệm",
        italic=True, align=WD_ALIGN_PARAGRAPH.CENTER, space_before=4, space_after=10
    )

    add_p(
        "• Phân tích độ lớn hiệu ứng (Effect Size Cohen's d):\n"
        "  Độ lớn hiệu ứng chuẩn hóa tính theo công thức: d = (X̄_TN - X̄_ĐC) / S_pooled = (8.19 - 7.12) / 1.042 = 1.03.\n"
        "  Theo tiêu chuẩn đánh giá của Cohen, giá trị d = 1.03 > 0.8 thuộc mức 'Mức độ ảnh hưởng rất lớn' (Huge Effect Size). Điều này chứng minh rằng sự tiến bộ vượt bậc của học sinh lớp 11A4 là do tác động trực tiếp của phương pháp khai thác mô phỏng số LCEDU, chứ không phải do các yếu tố ngẫu nhiên."
    )

    add_p("c) Khảo sát mức độ hứng thú và thái độ học tập của học sinh lớp 11A4:")
    add_p("Kết quả khảo sát qua phiếu thăm dò ẩn danh 42 học sinh lớp 11A4 sau thực nghiệm cho thấy phản hồi đặc biệt tích cực:")
    add_p("• Mức độ 'Rất hứng thú và say mê': 27 học sinh (chiếm 64.3%).")
    add_p("• Mức độ 'Hứng thú, tích cực': 12 học sinh (chiếm 28.6%).")
    add_p("• Mức độ 'Bình thường': 3 học sinh (chiếm 7.1%).")
    add_p("• Mức độ 'Không hứng thú / Thấy phức tạp': 0 học sinh (0.0%).")
    add_p(
        "Đặc biệt, 92.8% học sinh khẳng định nhờ có mô phỏng trực quan trên LCEDU, các em đã 'hiểu rõ bản chất vì sao động năng và thế năng biến thiên với chu kỳ T/2' và 'không còn sợ các bài toán đọc đồ thị li độ - thời gian'."
    )

    add_heading_2("2. Tính mới và tính sáng tạo")
    add_p(
        "Đề tài sở hữu 4 tính mới và tính sáng tạo nổi bật, giải quyết triệt để các khoảng trống của các công cụ thí nghiệm ảo hiện có:"
    )
    add_p(
        "1. Kiến trúc đồ họa động 3 trong 1 đồng bộ thời gian thực: Tích hợp trực tiếp trên cùng một màn hình quan sát cả chuyển động cơ học thực tế, vòng tròn lượng giác đồng pha và hệ thống đồ thị động 5 chế độ. Sự đồng bộ này chưa từng xuất hiện trên bất kỳ phần mềm thí nghiệm ảo nào tại Việt Nam."
    )
    add_p(
        "2. Đột phá công nghệ tương tác hai chiều (Bidirectional Parameter Tuning): Không chỉ cho phép thay đổi thông số đầu vào để xem đồ thị (1 chiều như PhET hay GeoGebra), LCEDU cho phép người học can thiệp ngược lại vào từng đại lượng trên công thức toán học để tự động điều chỉnh trạng thái dao động, thúc đẩy tư duy toán - lý hai chiều sâu sắc."
    )
    add_p(
        "3. Chế độ thí nghiệm giải mã ảo 'Hộp đen đo chu kỳ': Chuyển hóa phương pháp giải bài tập Vật lý truyền thống thành trải nghiệm khám phá khoa học lôi cuốn, rèn luyện kỹ năng thực hành đo đạc chính xác bằng đồng hồ bấm giây kỹ thuật số ảo."
    )
    add_p(
        "4. Công nghệ Web thuần khiết không rào cản: Phát triển trên chuẩn React 19 / TypeScript, tương thích hoàn hảo từ máy tính bảng, điện thoại di động đến máy tính để bàn, phù hợp tối đa với điều kiện cơ sở vật chất CNTT thực tế tại các trường THPT vùng nông thôn như THPT Lộc An."
    )

    add_heading_2("3. Tồn tại, hạn chế")
    add_p(
        "Bên cạnh những kết quả vượt trội, đề tài vẫn còn một số tồn tại kỹ thuật nhất định cần tiếp tục hoàn thiện trong các giai đoạn tiếp theo:"
    )
    add_p("• Giới hạn xấp xỉ góc bé của con lắc đơn: Hiện tại mô hình con lắc đơn đang được tối ưu hóa cho góc lệch bé (α ≤ 10°). Khi học sinh cố tình kéo biên độ góc lớn hơn, hệ thống chưa hỗ trợ giải phương trình tích phân elliptic phi tuyến hoàn chỉnh.")
    add_p("• Mô hình ma sát chưa tính đến lực cản phức tạp: Hệ số ma sát hiện được mô phỏng theo mô hình suy giảm hàm mũ lý thuyết exp(-γt), chưa tích hợp lực cản nhớt phi tuyến theo lũy thừa bậc hai của vận tốc (F_cản = -b·v²).")
    add_p("• Yêu cầu về kết nối mạng: Do được triển khai dưới dạng ứng dụng web đám mây, nếu đường truyền Internet tại trường học gặp sự cố gián đoạn, quá trình nạp tài nguyên ban đầu có thể bị chậm.")

    add_heading_2("4. Lưu ý kỹ thuật và điều kiện áp dụng hiệu quả")
    add_p(
        "Để khai thác mô phỏng số LCEDU đạt hiệu quả sư phạm cao nhất, giáo viên và học sinh cần lưu ý các điều kiện kỹ thuật sau:"
    )
    add_p("• Về thiết bị: Khuyến khích sử dụng trình duyệt web phiên bản mới nhất (Google Chrome phiên bản ≥ 110, Microsoft Edge hoặc Safari) và bật chế độ tăng tốc phần cứng (Hardware Acceleration) trong cài đặt trình duyệt để đảm bảo tốc độ khung hình 60 FPS mượt mà.")
    add_p("• Về phương pháp: Mô phỏng số là công cụ hỗ trợ tư duy, không thể thay thế hoàn toàn việc rèn luyện kỹ năng tính toán đại số và biến đổi công thức trên giấy. Giáo viên cần yêu cầu học sinh giải thích bản chất hiện tượng trước khi mở mô phỏng kiểm chứng, tránh tình trạng học sinh chỉ bấm nút ngẫu nhiên mà không suy nghĩ.")

    add_heading_2("5. Hướng phát triển đề tài")
    add_p("• Mở rộng ngân hàng mô phỏng sang các chuyên đề tiếp theo: Sóng cơ và sóng âm, Dao động tắt dần - Dao động cưỡng bức và hiện tượng Cộng hưởng cơ học, Dao động điện từ trong mạch LC (Vật lí 12).")
    add_p("• Tích hợp trợ lý trí tuệ nhân tạo (LC AI Studio): Tự động phân tích đồ thị do học sinh vẽ, phát hiện các điểm lỗi sai trong bài tập và đưa ra gợi ý gợi mở theo thời gian thực.")
    add_p("• Đóng gói thành ứng dụng di động đa nền tảng (PWA / Mobile App) hỗ trợ hoạt động ngoại tuyến (Offline Mode) không cần mạng Internet.")

    # =========================================================================
    # VI. KẾT LUẬN
    # =========================================================================
    add_heading_1("VI. KẾT LUẬN")
    add_p(
        "1. Đề tài 'Khai thác mô phỏng số trên hệ thống LCEDU nhằm phát triển năng lực giải bài tập Dao động cơ học cho học sinh lớp 11A4 Trường THPT Lộc An' đã hoàn thành toàn diện các mục đích và nhiệm vụ nghiên cứu đặt ra. Phân hệ mô phỏng số LCEDU được xây dựng hoàn chỉnh, chạy ổn định, trực quan và đem lại trải nghiệm học tập vượt trội."
    )
    add_p(
        "2. Kết quả thực nghiệm sư phạm với 84 học sinh (42 HS lớp thực nghiệm 11A4 và 42 HS lớp đối chứng 11A5) đã chứng minh tính hiệu quả vượt bậc: Điểm trung bình bài kiểm tra của lớp thực nghiệm đạt 8.19 (vượt xa lớp đối chứng đạt 7.12), tỷ lệ học sinh Giỏi đạt 45.2% (gấp hơn 2.3 lần lớp đối chứng), độ lớn hiệu ứng đạt mức rất lớn (Cohen's d = 1.03) với ý nghĩa thống kê p < 0.001."
    )
    add_p(
        "3. Đề tài không chỉ nâng cao chất lượng dạy học Vật lý tại Trường THPT Lộc An mà còn là minh chứng thuyết phục cho tinh thần đổi mới sáng tạo, hiện thực hóa mục tiêu chuyển đổi số trong giáo dục của Chương trình GDPT 2018, góp phần hình thành thế hệ học sinh Việt Nam tự tin, am hiểu khoa học và làm chủ công nghệ tương lai."
    )

    # =========================================================================
    # TÀI LIỆU THAM KHẢO
    # =========================================================================
    add_heading_1("TÀI LIỆU THAM KHẢO")
    add_p("1. Bộ Giáo dục và Đào tạo (2018), Chương trình Giáo dục phổ thông 2018 – Môn Vật lí (Ban hành kèm theo Thông tư số 32/2018/TT-BGDĐT ngày 26/12/2018).")
    add_p("2. Vũ Văn Hùng (Tổng Chủ biên) (2023), Sách giáo khoa Vật lí 11 – Bộ sách Kết nối tri thức với cuộc sống, NXB Giáo dục Việt Nam.")
    add_p("3. Nguyễn Văn Khánh (Tổng Chủ biên) (2023), Sách giáo khoa Vật lí 11 – Bộ sách Cánh diều, NXB Đại học Sư phạm.")
    add_p("4. Nguyễn Thị Nga (2020), Tổ chức hoạt động dạy học Vật lí theo định hướng phát triển năng lực mô hình hóa của học sinh trung học phổ thông, Tạp chí Khoa học Giáo dục Việt Nam, Số 28, tr. 45-51.")
    add_p("5. Sweller, J. (2011), Cognitive Load Theory, Psychology of Learning and Motivation, Vol. 55, pp. 37-76.")
    add_p("6. Wieman, C. E., Adams, W. K., & Perkins, K. K. (2008), PhET: Simulations that enhance learning, Science, 322(5902), 682-683.")
    add_p("7. Verlet, L. (1967), Computer 'Experiments' on Classical Fluids. I. Thermodynamical Properties of Lennard-Jones Molecules, Physical Review, 159(1), 98-103.")

    # =========================================================================
    # PHỤ LỤC
    # =========================================================================
    add_heading_1("PHỤ LỤC")

    add_heading_2("PHỤ LỤC 1: PHIẾU KHẢO SÁT HỨNG THÚ VÀ Ý KIẾN HỌC SINH")
    add_p("Họ và tên học sinh (không bắt buộc): ..................................................... Lớp: 11A4")
    add_p("Các em hãy đọc kỹ các câu hỏi sau và đánh dấu (X) vào mức độ phù hợp nhất với ý kiến của mình:")
    
    survey_table = doc.add_table(rows=6, cols=5)
    survey_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(survey_table)
    s_headers = ["Nội dung khảo sát", "Rất đồng ý", "Đồng ý", "Phân vân", "Không đồng ý"]
    for j, h in enumerate(s_headers):
        cell = survey_table.rows[0].cells[j]
        set_cell_background(cell, "F1F5F9")
        set_cell_margins(cell, top=100, bottom=100, left=100, right=100)
        p = cell.paragraphs[0]
        r = p.add_run(h)
        r.bold = True
        r.font.name = 'Times New Roman'
        r.font.size = Pt(11)

    survey_items = [
        "1. Mô phỏng LCEDU giúp em hiểu rõ mối quan hệ giữa li độ, vận tốc và gia tốc trong dao động điều hòa.",
        "2. Đồ thị động năng và thế năng trên LCEDU giúp em giải thích bản chất định luật bảo toàn cơ năng dễ dàng hơn.",
        "3. Em cảm thấy tự tin hơn khi gặp các bài toán đồ thị dao động sau khi thực hành trên hệ thống.",
        "4. Tính năng 'Thử thách Hộp đen đo chu kỳ' tạo cho em sự hào hứng và tư duy nghiên cứu thực nghiệm.",
        "5. Em mong muốn tiếp tục được sử dụng LCEDU trong các chuyên đề Vật lý tiếp theo."
    ]
    for i, itm in enumerate(survey_items):
        row = survey_table.rows[i+1]
        for j in range(5):
            cell = row.cells[j]
            set_cell_margins(cell, top=80, bottom=80, left=100, right=100)
            p = cell.paragraphs[0]
            if j == 0:
                p.alignment = WD_ALIGN_PARAGRAPH.LEFT
                r = p.add_run(itm)
                r.font.name = 'Times New Roman'
                r.font.size = Pt(11)
            else:
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                r = p.add_run("[  ]")
                r.font.name = 'Times New Roman'
                r.font.size = Pt(11)

    add_p("", space_after=10)

    add_heading_2("PHỤ LỤC 2: HỆ THỐNG BÀI TẬP THỰC NGHIỆM ĐIỂN HÌNH TƯƠNG THÍCH VỚI LCEDU")
    add_p("Bài tập 1 (Đọc đồ thị và xác định pha dao động - Mức độ Thông hiểu):")
    add_p("Một vật dao động điều hòa trên trục Ox có phương trình li độ x = 8 cos(10t - π/3) (cm).")
    add_p("a) Xác định biên độ, tần số góc, chu kỳ và pha ban đầu của dao động.")
    add_p("b) Xác định thời điểm đầu tiên vật đi qua vị trí cân bằng theo chiều dương.")
    add_p("c) Khai thác LCEDU: Thiết lập A = 8cm, omega = 10 rad/s, phi = -π/3; quan sát vòng tròn lượng giác và đồ thị x(t) để kiểm chứng kết quả tính toán.")

    add_p("Bài tập 2 (Bảo toàn cơ năng và chuyển hóa năng lượng - Mức độ Vận dụng):")
    add_p("Một con lắc lò xo có k = 25 N/m, m = 250 g, dao động với biên độ A = 8 cm.")
    add_p("a) Tính cơ năng toàn phần của con lắc.")
    add_p("b) Tìm vị trí của vật tại thời điểm động năng bằng 3 lần thế năng (Wd = 3Wt). Tính vận tốc của vật tại vị trí đó.")
    add_p("c) Khai thác LCEDU: Dùng thanh trượt điều chỉnh Wd = 3Wt, quan sát readout li độ x và vận tốc v hiển thị tức thời để so sánh với đáp số tự luận.")

    add_p("Bài tập 3 (Thực nghiệm ảo Hộp đen - Mức độ Vận dụng cao):")
    add_p("Một lò xo có độ cứng k = 50 N/m được gắn với một vật nặng m chưa biết khối lượng trong chế độ Hộp đen của LCEDU. Học sinh dùng đồng hồ bấm giây kỹ thuật số đo thời gian của 10 dao động toàn phần thu được kết quả t = 5.65 s.")
    add_p("a) Tính chu kỳ dao động T của hệ.")
    add_p("b) Xác định khối lượng m của vật nặng trong hộp đen (lấy π² = 10).")
    add_p("c) Nhập kết quả vào ô kiểm tra trên LCEDU và giải thích sai số thực nghiệm.")

    # Lưu tài liệu
    output_filename = "KHKT_LC_Edu_Hoan_Chinh.docx"
    doc.save(output_filename)
    print(f"Đã tạo thành công tài liệu hoàn chỉnh: {output_filename} ({os.path.getsize(output_filename)} bytes)")

if __name__ == '__main__':
    create_report()

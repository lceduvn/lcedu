import os
import zipfile
import xml.sax.saxutils as sax

OUT_DOCX = r"d:\Project\WebSite\LCEdu\documents\Báo cáo KHKT LC Edu.docx"
IMG_DIR = r"d:\Project\WebSite\LCEdu\documents\images_redacted"

IMAGES = [
    ("Form_Cau2.png", "Hình 3.1: Kết quả khảo sát cảm nhận của học sinh khi tiếp cận kiến thức Vật lí mới (N = 66)."),
    ("Form_Cau3.png", "Hình 3.2: Kết quả khảo sát cách tiếp thu và giải quyết bài tập Dao động cơ học (N = 65)."),
    ("Form_Cau5.png", "Hình 3.3: Các rào cản và lỗi sai thường gặp của học sinh khi giải bài tập Dao động cơ học (N = 65)."),
    ("Teacher_Hub.png", "Hình 4.1: Giao diện Cổng Giáo viên (Teacher Hub) trên hệ thống LC Edu."),
    ("Admin_Hub.png", "Hình 4.2: Giao diện Cổng Quản trị viên (Admin Hub) trên hệ thống LC Edu."),
    ("Hinh_5_1_redacted.jpg", "Hình 5.1: Giáo viên hướng dẫn học sinh lớp 11A4 quan sát mô phỏng số trên hệ thống LC Edu."),
    ("Hinh_5_2_redacted.jpg", "Hình 5.2: Màn hình trình chiếu giao diện Quiz LC chuyên đề Dao động cơ học trên cổng giáo viên LC Edu."),
    ("Hinh_5_3_redacted.jpg", "Hình 5.3: Học sinh lớp 11A4 sử dụng thiết bị di động truy cập hệ thống LC Edu tham gia trả lời câu hỏi tương tác."),
    ("Hinh_5_4_redacted.jpg", "Hình 5.4: Giao diện làm bài trắc nghiệm trực tuyến trên thiết bị di động của học sinh."),
    ("Hinh_5_5_redacted.jpg", "Hình 5.5: Bảng theo dõi tiến độ và kết quả trả lời theo thời gian thực (Ma Trận Lớp) trên hệ thống LC Edu."),
    ("Hinh_5_6_redacted.jpg", "Hình 5.6: Toàn cảnh tổ chức hoạt động kiểm tra, đánh giá nhanh kết quả học tập qua hệ thống LC Edu."),
]

def p_xml(text, bold=False, italic=False, align="both", space_after=70, page_break_before=False, keep_next=False, hanging=False):
    jc = f'<w:jc w:val="{align}"/>' if align else ""
    pb = "<w:pageBreakBefore/>" if page_break_before else ""
    kn = "<w:keepNext/>" if keep_next else ""
    ind = '<w:ind w:left="720" w:hanging="720"/>' if hanging else ""
    b = "<w:b/>" if bold else ""
    i = "<w:i/>" if italic else ""
    esc = sax.escape(text)
    return (
        f'<w:p><w:pPr>{pb}{kn}{ind}{jc}<w:spacing w:before="0" w:after="{space_after}" w:line="240" w:lineRule="auto"/></w:pPr>'
        f'<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>'
        f'{b}{i}<w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr><w:t xml:space="preserve">{esc}</w:t></w:r></w:p>'
    )

def table_xml(headers, rows):
    cols = len(headers)
    col_w = int(9071 / cols)
    grid = "".join(f'<w:gridCol w:w="{col_w}"/>' for _ in range(cols))
    def cell(txt, bold=False):
        b = "<w:b/>" if bold else ""
        esc = sax.escape(str(txt))
        return (
            f'<w:tc><w:tcPr><w:tcW w:w="{col_w}" w:type="dxa"/></w:tcPr>'
            f'<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="30" w:after="30" w:line="240" w:lineRule="auto"/></w:pPr>'
            f'<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>'
            f'{b}<w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr><w:t>{esc}</w:t></w:r></w:p></w:tc>'
        )
    hdr_row = "<w:tr>" + "".join(cell(h, bold=True) for h in headers) + "</w:tr>"
    body_rows = "".join("<w:tr>" + "".join(cell(c) for c in r) + "</w:tr>" for r in rows)
    borders = (
        '<w:tblBorders>'
        '<w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/>'
        '<w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/>'
        '<w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/>'
        '<w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/>'
        '<w:insideH w:val="single" w:sz="4" w:space="0" w:color="000000"/>'
        '<w:insideV w:val="single" w:sz="4" w:space="0" w:color="000000"/>'
        '</w:tblBorders>'
    )
    return f'<w:tbl><w:tblPr><w:tblW w:w="9071" w:type="dxa"/>{borders}</w:tblPr><w:tblGrid>{grid}</w:tblGrid>{hdr_row}{body_rows}</w:tbl>'

def img_xml(rid, idx, cx=4200000, cy=2550000):
    return (
        f'<w:p><w:pPr><w:keepNext/><w:jc w:val="center"/><w:spacing w:before="40" w:after="20" w:line="240" w:lineRule="auto"/></w:pPr>'
        f'<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">'
        f'<wp:extent cx="{cx}" cy="{cy}"/><wp:docPr id="{idx}" name="Picture {idx}"/>'
        f'<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">'
        f'<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">'
        f'<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">'
        f'<pic:nvPicPr><pic:cNvPr id="{idx}" name="img{idx}"/><pic:cNvPicPr/></pic:nvPicPr>'
        f'<pic:blipFill><a:blip r:embed="{rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
        f'<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="{cx}" cy="{cy}"/></a:xfrm>'
        f'<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>'
        f'</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'
    )

body = []
body.append(p_xml("ĐỀ TÀI DỰ THI KHOA HỌC KĨ THUẬT", bold=True, align="center", space_after=40))
body.append(p_xml("TÊN ĐỀ TÀI: KHAI THÁC MÔ PHỎNG SỐ TRÊN HỆ THỐNG LC EDU NHẰM PHÁT TRIỂN NĂNG LỰC GIẢI BÀI TẬP DAO ĐỘNG CƠ HỌC CHO HỌC SINH LỚP 11A4 TRƯỜNG THPT LỘC AN", bold=True, align="center", space_after=50))
body.append(p_xml("LĨNH VỰC: CÔNG NGHỆ THÔNG TIN", bold=True, align="center", space_after=40))
body.append(p_xml("Học sinh thực hiện: 1. Lương Trung Nguyên; 2. Châu Nhật Đăng | Giáo viên hướng dẫn: Trần Thị Thu Hương", align="center", space_after=100))

# I. LÍ DO CHỌN ĐỀ TÀI
body.append(p_xml("I. LÍ DO CHỌN ĐỀ TÀI", bold=True, align="left", keep_next=True))
body.append(p_xml("Trong Chương trình Giáo dục phổ thông 2018 môn Vật lí lớp 11, chuyên đề Dao động cơ học giữ vai trò nền tảng, mở đầu cho việc nghiên cứu các quá trình biến thiên tuần hoàn trong tự nhiên và kỹ thuật. Tuy nhiên, đây lại là một trong những nội dung có mức độ trừu tượng cao đối với học sinh phổ thông. Bản chất của dao động điều hòa gắn liền với sự biến thiên liên tục theo thời gian, mối liên hệ hình chiếu tinh tế với chuyển động tròn đều cùng hệ thống đồ thị đa tầng phức hợp (li độ, vận tốc, gia tốc, động năng và thế năng). Khi chỉ tiếp cận qua những hình vẽ tĩnh trên mặt giấy, học sinh rất khó hình dung trọn vẹn tính đồng bộ về pha hay quy luật chuyển hóa năng lượng diễn ra trong từng khoảnh khắc."))
body.append(p_xml("Thực tế giảng dạy và khảo sát tại Trường THPT Lộc An cho thấy phần lớn học sinh lớp 11A4 vẫn giải bài tập Dao động cơ học theo lối mòn ghi nhớ công thức giải nhanh và đối chiếu hình vẽ tĩnh. Cách tiếp cận này khiến người học dễ rơi vào trạng thái lúng túng, nhầm lẫn dấu đại lượng hoặc sai sót khi gặp các bài toán đọc hiểu đồ thị và biện luận sự thay đổi thông số hệ dao động. Trong khi đó, việc ứng dụng công nghệ số tại lớp học mới chỉ dừng ở mức trình chiếu minh họa rời rạc, chưa tạo ra một không gian phòng thí nghiệm số sinh động để học sinh trực tiếp thao tác, dự đoán và kiểm chứng quy luật vật lý."))
body.append(p_xml("Xuất phát từ nhu cầu thực tiễn ấy, nhóm nghiên cứu lựa chọn đề tài: \"Khai thác mô phỏng số trên hệ thống LC Edu nhằm phát triển năng lực giải bài tập Dao động cơ học cho học sinh lớp 11A4 Trường THPT Lộc An\". Hệ thống LC Edu được định hướng trở thành nhịp cầu trực quan nối liền bản chất vật lý và ngôn ngữ toán học, giúp học sinh chuyển dịch từ lối học thuộc công thức sang tư duy trực quan – kiểm chứng mô hình một cách chủ động và hứng thú."))

# II. KHÁI QUÁT VỀ VẤN ĐỀ NGHIÊN CỨU
body.append(p_xml("II. KHÁI QUÁT VỀ VẤN ĐỀ NGHIÊN CỨU", bold=True, align="left", keep_next=True))
body.append(p_xml("1. Câu hỏi nghiên cứu", bold=True, align="left", keep_next=True))
body.append(p_xml("• Câu hỏi 1: Thực trạng nhận thức, kỹ năng và những rào cản lớn nhất mà học sinh lớp 11A4 Trường THPT Lộc An gặp phải khi giải bài tập Dao động cơ học (đặc biệt là bài toán đồ thị, tương quan pha và chuyển hóa năng lượng) là gì?"))
body.append(p_xml("• Câu hỏi 2: Phân hệ mô phỏng số tương tác trên nền tảng LC Edu cần được thiết kế với kiến trúc công nghệ, mô hình toán học và các tính năng tương tác hai chiều nào để biến những phương trình khô khan thành bức tranh chuyển động đa tầng sống động và giàu sức gợi mở?"))
body.append(p_xml("• Câu hỏi 3: Quy trình sư phạm tích hợp mô phỏng số LC Edu vào hoạt động giải bài tập Dao động cơ học cần được xây dựng theo những bước cụ thể nào để phát triển năng lực tự học, năng lực mô hình hóa và tư duy giải quyết vấn đề?"))
body.append(p_xml("• Câu hỏi 4: Việc khai thác mô phỏng số LC Edu theo quy trình đề xuất có tạo ra sự chuyển biến tích cực về phổ điểm (Pre-test so với Post-test) và mức độ hứng thú của học sinh lớp 11A4 hay không?"))

body.append(p_xml("2. Mục đích nghiên cứu", bold=True, align="left", keep_next=True))
body.append(p_xml("• Thiết kế và hoàn thiện phân hệ mô phỏng số tương tác thời gian thực về Dao động cơ học trên nền tảng web LC Edu, tương thích đa thiết bị và không đòi hỏi cài đặt phần mềm phụ trợ."))
body.append(p_xml("• Xây dựng quy trình sư phạm 4 bước chuẩn hóa trong việc khai thác mô phỏng số hỗ trợ học sinh giải các dạng bài tập Dao động cơ học theo định hướng phát triển phẩm chất, năng lực của Chương trình GDPT 2018."))
body.append(p_xml("• Triển khai thực nghiệm sư phạm tại lớp 11A4 Trường THPT Lộc An (N = 35 học sinh) để kiểm chứng tính khả thi, hiệu quả thực tế và xác lập cơ sở khoa học cho việc nhân rộng mô hình."))

body.append(p_xml("3. Nội dung nghiên cứu", bold=True, align="left", keep_next=True))
body.append(p_xml("• Nghiên cứu cơ sở lý luận về trực quan hóa tri thức, lý thuyết tải nhận thức (Cognitive Load Theory), nguyên lý liên kết đa biểu diễn và phương pháp mô hình hóa trong dạy học Vật lí THPT."))
body.append(p_xml("• Khảo sát thực trạng học tập chuyên đề Dao động cơ học và mức độ quá tải, mơ hồ của học sinh thông qua phiếu khảo sát trực tuyến Google Forms."))
body.append(p_xml("• Phát triển và tối ưu hóa giải thuật mô phỏng số (thuật toán tích phân Velocity-Verlet bảo toàn năng lượng, đồng bộ 3 trong 1 và cơ chế điều chỉnh thông số hai chiều công thức – đồ thị) trên hệ thống LC Edu."))
body.append(p_xml("• Tiến hành thực nghiệm sư phạm một nhóm (đánh giá trước – sau Pre-test và Post-test) tại lớp 11A4 (N = 35 học sinh); thu thập và phân tích số liệu bằng các công cụ thống kê toán học sư phạm."))

# III. PHƯƠNG PHÁP NGHIÊN CỨU
body.append(p_xml("III. PHƯƠNG PHÁP NGHIÊN CỨU", bold=True, align="left", keep_next=True))
body.append(p_xml("1. Phương pháp điều tra – thu thập dữ liệu", bold=True, align="left", keep_next=True))
body.append(p_xml("Nhóm nghiên cứu sử dụng phiếu khảo sát trực tuyến Google Forms (N = 66 lượt phản hồi) kết hợp phỏng vấn giáo viên và học sinh lớp 11A4 trước thực nghiệm. Kết quả khảo sát cho thấy tỷ lệ lớn học sinh gặp tình trạng quá tải nhận thức và mơ hồ khi tiếp cận chuyên đề: 57,6% (38/66) cho biết bị \"ngợp\" trước lượng công thức và định luật; 10,6% (7/66) cảm thấy áp lực vì kiến thức trừu tượng, khó ghi nhớ lâu; 9,1% (6/66) chỉ tập trung học thuộc công thức mẫu để ráp số mà chưa hiểu rõ bản chất. Khi giải bài tập Dao động cơ học, 33,8% (22/65) bị bối rối trước bài toán biến đổi nhiều đại lượng và 12,3% (8/65) còn mơ hồ, chưa hình dung rõ dao động điều hòa diễn ra như thế nào trong thực tế. Các lỗi sai phổ biến nhất gồm nhầm lẫn dấu (+)/(-) của li độ, vận tốc, gia tốc (41,5%), lúng túng khi khai thác đồ thị (38,5%) và quá tải công thức độc lập thời gian (35,4%)."))
body.append(p_xml("Ở câu hỏi cuối về giải pháp và công cụ mong muốn giúp hiểu bản chất và tăng hứng thú học tập (N = 65), 55,4% (36/65) học sinh đề xuất sử dụng thí nghiệm mô phỏng ảo trực quan và 55,4% (36/65) mong muốn được hướng dẫn từng bước \"giải mã\" đồ thị; 44,6% (29/65) đề xuất tăng cường thí nghiệm thực hành; 24,6% (16/65) cần sơ đồ tư duy/cẩm nang công thức cốt lõi và 20,0% (13/65) đề xuất thảo luận nhóm trực tiếp. Những số liệu này là căn cứ thực tiễn quan trọng định hướng cho việc thiết kế không gian học tập số trên LC Edu."))
body.append(img_xml("rIdImg1", 1, cx=4100000, cy=2150000))
body.append(p_xml(IMAGES[0][1], italic=True, align="center", space_after=50))
body.append(img_xml("rIdImg2", 2, cx=4100000, cy=2150000))
body.append(p_xml(IMAGES[1][1], italic=True, align="center", space_after=50))
body.append(img_xml("rIdImg3", 3, cx=4100000, cy=2300000))
body.append(p_xml(IMAGES[2][1], italic=True, align="center", space_after=60))

body.append(p_xml("2. Phương pháp nghiên cứu lý thuyết", bold=True, align="left", keep_next=True))
body.append(p_xml("• Phân tích cấu trúc nội dung, chuẩn kiến thức, kỹ năng và yêu cầu cần đạt của mạch nội dung Dao động trong Chương trình GDPT 2018 môn Vật lí (Thông tư 32/2018/TT-BGDĐT)."))
body.append(p_xml("• Tổng quan các công trình nghiên cứu và công cụ thí nghiệm ảo hiện có (PhET Interactive Simulations, GeoGebra, Physlets), chỉ ra những hạn chế khi áp dụng trực tiếp vào lớp học phổ thông Việt Nam như rào cản ngôn ngữ tiếng Anh, thiếu sự đồng bộ hai chiều giữa công thức SGK và đồ thị thực tế, cũng như chưa tích hợp hệ thống kiểm tra đánh giá thời gian thực."))
body.append(p_xml("• Nghiên cứu phương trình vi phân dao động điều hòa d²x/dt² + ω²x = 0 và giải thuật tích phân vận tốc Velocity-Verlet nhằm triệt tiêu sai số tích lũy năng lượng, bảo đảm tính chính xác vật lý trong suốt quá trình mô phỏng."))

body.append(p_xml("3. Phương pháp thực nghiệm sư phạm", bold=True, align="left", keep_next=True))
body.append(p_xml("Nhóm nghiên cứu thiết kế thực nghiệm sư phạm một nhóm theo mô hình đánh giá trước – sau (Pre-test / Post-test) trên lớp 11A4 (N = 35 học sinh) tại Trường THPT Lộc An. Trong suốt 8 tuần thực nghiệm, lớp 11A4 học tập và giải bài tập Dao động cơ học với sự hỗ trợ trực tiếp của phân hệ mô phỏng số LC Edu theo đúng phân phối chương trình và do cùng một giáo viên bộ môn giảng dạy."))
body.append(p_xml("Để bảo đảm tính khách quan khoa học, nhóm nghiên cứu ghi nhận và kiểm soát các yếu tố gây nhiễu gồm: (i) hiệu ứng mới lạ (novelty effect) khi học sinh tiếp cận thiết bị và mô phỏng tương tác lần đầu; (ii) sự khác biệt về cấu trúc giữa đề Pre-test và Post-test; và (iii) quy định quản lý sử dụng điện thoại thông minh trong giờ học nhằm bảo đảm học sinh chỉ truy cập đúng phân hệ LC Edu. Dữ liệu điểm kiểm tra được xử lý ẩn danh hoàn toàn bằng các đại lượng thống kê: Điểm trung bình cộng (X̄), Phương sai (S²), Độ lệch chuẩn (S), Hệ số biến thiên (V%), kiểm định t-Student ghép cặp (paired t-test) và độ lớn hiệu ứng Cohen's d."))

# IV. TIẾN HÀNH NGHIÊN CỨU
body.append(p_xml("IV. TIẾN HÀNH NGHIÊN CỨU", bold=True, align="left", keep_next=True))
body.append(p_xml("1. Xây dựng kế hoạch nghiên cứu", bold=True, align="left", keep_next=True))
body.append(table_xml(
    ["Giai đoạn", "Thời gian", "Nội dung công việc trọng tâm"],
    [
        ["Giai đoạn 1", "01/2026 – 04/2026", "Khảo sát thực trạng tại THPT Lộc An; nghiên cứu cơ sở lý luận; xác định câu hỏi và mục tiêu nghiên cứu."],
        ["Giai đoạn 2", "05/2026 – 09/2026", "Thiết kế kiến trúc phần mềm, lập trình mô phỏng số LC Edu trên React/Canvas; xây dựng cơ sở dữ liệu bài tập."],
        ["Giai đoạn 3", "09/2026 – 11/2026", "Triển khai thực nghiệm sư phạm tại lớp 11A4 (N = 35 HS); tổ chức giải bài tập với mô phỏng số; kiểm tra Pre-test và Post-test."],
        ["Giai đoạn 4", "11/2026 – 12/2026", "Xử lý, phân tích số liệu thống kê; viết báo cáo nghiên cứu KHKT và hoàn thiện hồ sơ dự thi."],
    ]
))
body.append(p_xml("Bảng 4.1: Kế hoạch triển khai nghiên cứu trong năm 2026.", italic=True, align="center", space_after=60))

body.append(p_xml("2. Công cụ, nền tảng công nghệ và cơ sở dữ liệu bài tập trên LC Edu", bold=True, align="left", keep_next=True))
body.append(p_xml("Hệ thống LC Edu được kiến tạo trên nền tảng web hiện đại (React 19, TypeScript, Tailwind CSS v4, Three.js / Canvas) và tích hợp trợ lý học tập LCAI, tối ưu hóa tốc độ 60 khung hình/giây (FPS) trên các trình duyệt phổ biến mà không cần cài đặt phần mềm phụ trợ. Đóng góp kỹ thuật trực tiếp của nhóm học sinh tập trung vào mô-đun mô phỏng Dao động cơ học, hòa quyện vào hệ sinh thái học tập sẵn có theo đúng tiến trình nhận thức tự nhiên của người học:"))
body.append(p_xml("2.1. Thí nghiệm mô phỏng trực quan (Thí nghiệm):", bold=True, align="left", keep_next=True))
body.append(p_xml("Phân hệ Phòng Thí nghiệm Vật lý 3D đóng vai trò trung tâm, nơi các phương trình vi phân trừu tượng trở thành chuyển động trực quan sinh động. Hệ thống tái hiện chính xác 3 hệ dao động trọng tâm theo Chương trình GDPT 2018: (a) Con lắc lò xo nằm ngang giải số bằng thuật toán Velocity-Verlet giúp duy trì định luật bảo toàn cơ năng W = Wđ + Wt = const; (b) Con lắc lò xo thẳng đứng tự động tính độ biến dạng tĩnh Δl₀ = mg/k và biểu diễn chân thực trạng thái dãn, nén; (c) Con lắc đơn dao động góc bé (α₀ ≤ 10° ≈ 0,17 rad). Điểm nhấn công nghệ là cơ chế điều chỉnh thông số hai chiều từ công thức (Bidirectional Parameter Tuning) theo hệ thức độc lập thời gian A² = x² + (v/ω)², cho phép học sinh thay đổi trực tiếp v, A, vmax, amax hoặc năng lượng để quan sát hệ thống tự động cập nhật đồng bộ nhịp nhàng theo thời gian thực."))
body.append(p_xml("2.2. Hệ thống Tài liệu & Lý thuyết (Lý thuyết):", bold=True, align="left", keep_next=True))
body.append(p_xml("Kho Tài liệu học tập cung cấp các bài giảng số bố cục A4 chuẩn mực, hỗ trợ hiển thị sắc nét công thức Toán LaTeX, hình ảnh, video minh họa và liên kết trực tiếp với các bài tập củng cố ngay dưới nội dung bài học, tạo nên dòng chảy liền mạch từ lý thuyết đến thực hành."))
body.append(p_xml("2.3. Hệ thống Ôn luyện & Kiểm tra (Ôn và Kiểm tra):", bold=True, align="left", keep_next=True))
body.append(p_xml("Bao gồm phân hệ Đấu trí Quiz LC trực tuyến (tham gia nhanh qua mã PIN 6 chữ số, thi đấu thời gian thực và xem lại lời giải chi tiết sau mỗi lượt đấu) cùng Cổng Khảo thí & Đề thi hỗ trợ đề ma trận 3 phần (4 lựa chọn, Đúng/Sai, Trả lời ngắn) hoặc đề PDF kèm Phiếu trả lời tự động lưu tiến độ làm bài."))
body.append(p_xml("2.4. Hệ thống Theo dõi trạng thái & Tiến độ (Status):", bold=True, align="left", keep_next=True))
body.append(p_xml("Bảng tin Status LC đóng vai trò không gian trao đổi học thuật cởi mở, hỗ trợ soạn thảo công thức LaTeX, gắn thẻ @lcid, đính kèm hình ảnh/tài liệu và theo dõi phản hồi, tiến độ học tập theo thời gian thực giữa giáo viên và học sinh."))
body.append(p_xml("2.5. Phân hệ Lớp học dành cho Giáo viên & Quản trị viên (Teacher Hub & Admin Hub):", bold=True, align="left", keep_next=True))
body.append(p_xml("Không gian Lớp học cho phép giáo viên giao bài giảng, tổ chức phòng Quiz LC, giao đề kiểm tra và theo dõi Ma Trận Lớp theo thời gian thực; trong khi Admin Hub hỗ trợ quản lý tài khoản, phân quyền người dùng và giám sát vận hành ổn định toàn hệ thống."))
body.append(img_xml("rIdImg4", 4, cx=4200000, cy=2450000))
body.append(p_xml(IMAGES[3][1], italic=True, align="center", space_after=50))
body.append(img_xml("rIdImg5", 5, cx=4200000, cy=2450000))
body.append(p_xml(IMAGES[4][1], italic=True, align="center", space_after=60))

body.append(p_xml("3. Cơ chế tác động của mô phỏng số LC Edu đối với người học", bold=True, align="left", keep_next=True))
body.append(p_xml("1. Trực quan hóa khái niệm trừu tượng: Hiển thị đồng thời vector vận tốc v⃗ (luôn cùng hướng chuyển động) và vector lực kéo về F⃗ (luôn hướng về vị trí cân bằng, đổi chiều tại x = 0), giúp học sinh nắm bắt bản chất động lực học ngay trên màn hình."))
body.append(p_xml("2. Liên kết đa biểu diễn (Multi-representation Mapping): Kết nối đồng bộ 3 tầng biểu diễn — chuyển động cơ học thực tế, điểm chuyển động tròn đều trên vòng tròn lượng giác tương ứng hình chiếu P(x), và hệ thống đồ thị sóng sin x(t), v(t), a(t), năng lượng — giúp học sinh giải mã trực tiếp mối quan hệ lệch pha."))
body.append(p_xml("3. Tương tác kéo – thả trực tiếp: Cho phép học sinh dùng chuột hoặc thao tác chạm kéo dãn vật nặng ngay trên màn hình và quan sát độ dãn (cm) cùng lực kéo (N) biến thiên tức thời."))
body.append(p_xml("4. Giảm tải nhận thức thừa (Extraneous Cognitive Load): Tự động hóa các phép tính trung gian lặp lại, giải phóng dung lượng trí nhớ làm việc để học sinh tập trung vào phân tích hiện tượng và lập luận giải toán."))

body.append(p_xml("4. Quy trình 4 bước khai thác mô phỏng số trong giải bài tập Vật lí", bold=True, align="left", keep_next=True))
body.append(p_xml("• Bước 1: Phân tích bài toán và mô hình hóa giả thuyết — Học sinh đọc đề, xác định loại hệ dao động (lò xo ngang, lò xo đứng hoặc con lắc đơn), trích xuất các thông số ban đầu (m, k, l, A, φ) và xác định đại lượng cần tìm."))
body.append(p_xml("• Bước 2: Thiết lập tham số và khởi tạo trạng thái trên LC Edu — Lựa chọn hệ dao động tương ứng, điều chỉnh thanh trượt thông số khớp với dữ kiện, bật/tắt vector v⃗, F⃗ và chọn chế độ đồ thị phù hợp."))
body.append(p_xml("• Bước 3: Quan sát chuyển động, thu thập dữ liệu và kiểm chứng quy luật — Vận hành mô phỏng, sử dụng nút \"Từng bước\" (Step forward) để dừng tại các thời điểm đặc biệt (qua VTCB, đến biên, Wđ = 3Wt...) và đối chiếu giá trị tức thời với đồ thị."))
body.append(p_xml("• Bước 4: Thiết lập phương trình giải toán và đối chiếu kiểm nghiệm — Trình bày lời giải toán học vào vở, tính toán đáp số và nhập vào LC Edu để kiểm chứng lại; nếu có sai lệch, học sinh quay lại mô phỏng để tự phát hiện mắt xích nhầm lẫn trong suy luận."))

# V. PHÂN TÍCH KẾT QUẢ
body.append(p_xml("V. PHÂN TÍCH KẾT QUẢ", bold=True, align="left", keep_next=True))
body.append(p_xml("1. Kết quả thực nghiệm và khảo sát đánh giá tại lớp 11A4 (N = 35)", bold=True, align="left", keep_next=True))
body.append(p_xml("Toàn bộ dữ liệu điểm kiểm tra trước (Pre-test) và sau thực nghiệm (Post-test) của 35 học sinh lớp 11A4 được xử lý ẩn danh hoàn toàn. Kết quả thống kê mô tả và phân bố phổ điểm được tổng hợp ở Bảng 5.1 và Bảng 5.2:"))

body.append(table_xml(
    ["Giai đoạn đánh giá", "Sĩ số (N)", "Điểm TB (X̄)", "Độ lệch chuẩn (S)", "Trung vị", "Thấp nhất – Cao nhất"],
    [
        ["Trước thực nghiệm (Pre-test)", "35", "6,83", "1,52", "7,30", "3,8 – 9,0"],
        ["Sau thực nghiệm (Post-test)", "35", "7,33", "1,77", "8,00", "2,7 – 10,0"],
    ]
))
body.append(p_xml("Bảng 5.1: Tham số thống kê mô tả điểm kiểm tra trước và sau thực nghiệm tại lớp 11A4 (N = 35).", italic=True, align="center", space_after=60))

body.append(table_xml(
    ["Giai đoạn đánh giá", "Giỏi (8,0 – 10)", "Khá (6,5 – 7,9)", "Trung bình (5,0 – 6,4)", "Yếu / Kém (< 5,0)"],
    [
        ["Trước thực nghiệm (Pre-test)", "11 HS (31,4%)", "13 HS (37,1%)", "5 HS (14,3%)", "6 HS (17,1%)"],
        ["Sau thực nghiệm (Post-test)", "18 HS (51,4%)", "6 HS (17,1%)", "7 HS (20,0%)", "4 HS (11,4%)"],
    ]
))
body.append(p_xml("Bảng 5.2: Phân bố phổ điểm theo mức xếp loại trước và sau thực nghiệm tại lớp 11A4 (N = 35).", italic=True, align="center", space_after=60))

body.append(p_xml("Số liệu cho thấy điểm trung bình của lớp 11A4 tăng từ 6,83 lên 7,33 (mức tăng trung bình ghép cặp +0,51 điểm; độ lệch chuẩn hiệu số S_d = 1,29; kiểm định t-Student ghép cặp t = 2,32 với df = 34, p < 0,05; độ lớn hiệu ứng Cohen's d = 0,39). Phổ điểm có sự dịch chuyển tích cực rõ rệt: tỉ lệ học sinh đạt mức Giỏi tăng từ 31,4% lên 51,4% (+20,0 điểm phần trăm), trong khi tỉ lệ Yếu/Kém giảm từ 17,1% xuống 11,4%, với 22/35 học sinh (62,9%) cải thiện điểm số sau thực nghiệm."))

for idx, (fname, cap) in enumerate(IMAGES[5:], start=6):
    rid = f"rIdImg{idx}"
    body.append(img_xml(rid, idx, cx=4200000, cy=2550000))
    body.append(p_xml(cap, italic=True, align="center", space_after=50))

body.append(p_xml("2. Tính mới và tính sáng tạo", bold=True, align="left", keep_next=True))
body.append(p_xml("1. Kiến trúc đồ họa động 3 trong 1 đồng bộ thời gian thực: Tích hợp trên cùng một màn hình chuyển động cơ học, vòng tròn lượng giác đồng pha và hệ thống đồ thị động đa tầng."))
body.append(p_xml("2. Cơ chế tương tác hai chiều (Bidirectional Parameter Tuning): Cho phép người học điều chỉnh ngược các đại lượng trên công thức để cập nhật tức thời trạng thái mô phỏng."))
body.append(p_xml("3. Công nghệ Web đa nền tảng: Phát triển trên React 19 / TypeScript, tương thích từ điện thoại di động đến máy tính để bàn, phù hợp với điều kiện thực tế tại Trường THPT Lộc An."))

body.append(p_xml("3. Tồn tại, hạn chế", bold=True, align="left", keep_next=True))
body.append(p_xml("• Giới hạn xấp xỉ góc bé của con lắc đơn (α ≤ 10°), chưa hỗ trợ giải phương trình tích phân elliptic phi tuyến cho góc lớn."))
body.append(p_xml("• Mô hình ma sát hiện mô phỏng theo suy giảm hàm mũ exp(-γt), chưa tích hợp lực cản nhớt phi tuyến theo bình phương vận tốc (F_cản = -b·v²)."))
body.append(p_xml("• Phụ thuộc kết nối Internet khi nạp tài nguyên ban đầu do triển khai dưới dạng ứng dụng web đám mây."))

body.append(p_xml("4. Lưu ý kỹ thuật và điều kiện áp dụng hiệu quả", bold=True, align="left", keep_next=True))
body.append(p_xml("• Về thiết bị: Sử dụng trình duyệt web phiên bản mới (Chrome ≥ 110, Edge, Safari) và bật tăng tốc phần cứng (Hardware Acceleration) để duy trì tốc độ khung hình 60 FPS."))
body.append(p_xml("• Về phương pháp: Mô phỏng số là công cụ hỗ trợ tư duy, không thay thế việc rèn luyện biến đổi đại số trên giấy; giáo viên cần yêu cầu học sinh dự đoán trước khi kiểm chứng và quản lý chặt chẽ thiết bị di động trong giờ học."))

body.append(p_xml("5. Hướng phát triển đề tài", bold=True, align="left", keep_next=True))
body.append(p_xml("• Mở rộng ngân hàng mô phỏng sang các chuyên đề Sóng cơ và sóng âm, Dao động tắt dần – cưỡng bức – cộng hưởng và Dao động điện từ mạch LC (Vật lí 12)."))
body.append(p_xml("• Tích hợp trợ lý AI (LCAI) hỗ trợ phân tích đồ thị do học sinh vẽ và gợi ý lỗi sai theo thời gian thực; đóng gói ứng dụng PWA hỗ trợ chế độ ngoại tuyến (Offline Mode)."))

# VI. KẾT LUẬN
body.append(p_xml("VI. KẾT LUẬN", bold=True, align="left", keep_next=True))
body.append(p_xml("1. Đề tài đã hoàn thành các mục tiêu nghiên cứu đặt ra, xây dựng hoàn chỉnh phân hệ mô phỏng số Dao động cơ học trên nền tảng LC Edu và quy trình sư phạm 4 bước."))
body.append(p_xml("2. Kết quả thực nghiệm sư phạm trên lớp 11A4 (N = 35 học sinh) cho thấy điểm trung bình tăng từ 6,83 lên 7,33 (t = 2,32, p < 0,05, Cohen's d = 0,39), tỉ lệ học sinh Giỏi tăng từ 31,4% lên 51,4% và 62,9% học sinh cải thiện điểm số."))
body.append(p_xml("3. Đề tài góp phần đổi mới phương pháp dạy học Vật lí tại Trường THPT Lộc An theo định hướng phát triển năng lực của Chương trình GDPT 2018."))

# TÀI LIỆU THAM KHẢO (trang riêng, không đánh số, sắp xếp A-Z, thụt lề treo)
body.append(p_xml("TÀI LIỆU THAM KHẢO", bold=True, align="left", space_after=80, page_break_before=True, keep_next=True))
refs = [
    "Bộ Giáo dục và Đào tạo (2018), Chương trình Giáo dục phổ thông 2018 – Môn Vật lí (Ban hành kèm theo Thông tư số 32/2018/TT-BGDĐT ngày 26/12/2018).",
    "Nguyễn Thị Nga (2020), Tổ chức hoạt động dạy học Vật lí theo định hướng phát triển năng lực mô hình hóa của học sinh trung học phổ thông, Tạp chí Khoa học Giáo dục Việt Nam, Số 28, tr. 45–51.",
    "Nguyễn Văn Khánh (Tổng Chủ biên) (2023), Sách giáo khoa Vật lí 11 – Bộ sách Cánh diều, NXB Đại học Sư phạm.",
    "Sweller, J. (2011), Cognitive Load Theory, Psychology of Learning and Motivation, Vol. 55, pp. 37–76.",
    "Verlet, L. (1967), Computer \"Experiments\" on Classical Fluids. I. Thermodynamical Properties of Lennard-Jones Molecules, Physical Review, 159(1), 98–103.",
    "Vũ Văn Hùng (Tổng Chủ biên) (2023), Sách giáo khoa Vật lí 11 – Bộ sách Kết nối tri thức với cuộc sống, NXB Giáo dục Việt Nam.",
    "Wieman, C. E., Adams, W. K., & Perkins, K. K. (2008), PhET: Simulations that enhance learning, Science, 322(5902), 682–683.",
]
for r in refs:
    body.append(p_xml(r, align="both", space_after=60, hanging=True))

doc_xml = (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" '
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
    'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">'
    '<w:body>' + "".join(body) +
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>'
    '<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1701" w:header="708" w:footer="708" w:gutter="0"/>'
    '</w:sectPr></w:body></w:document>'
)

rels_items = "".join(
    f'<Relationship Id="rIdImg{i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/{fname}"/>'
    for i, (fname, _) in enumerate(IMAGES, start=1)
)
doc_rels = f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">{rels_items}</Relationships>'
pkg_rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'
content_types = (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    '<Default Extension="xml" ContentType="application/xml"/>'
    '<Default Extension="jpg" ContentType="image/jpeg"/>'
    '<Default Extension="png" ContentType="image/png"/>'
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
    '</Types>'
)

os.makedirs(os.path.dirname(OUT_DOCX), exist_ok=True)
with zipfile.ZipFile(OUT_DOCX, "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("[Content_Types].xml", content_types)
    z.writestr("_rels/.rels", pkg_rels)
    z.writestr("word/document.xml", doc_xml)
    z.writestr("word/_rels/document.xml.rels", doc_rels)
    for fname, _ in IMAGES:
        z.write(os.path.join(IMG_DIR, fname), f"word/media/{fname}")

print("Generated:", OUT_DOCX)

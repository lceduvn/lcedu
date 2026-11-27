import { tracker } from '../analytics';
import React, { useState } from 'react';
import { executeLCAIApiCall } from '../services/lcaiApiService';
import {
  X,
  Sparkles,
  Check,
  AlertCircle,
  BookOpen,
  User,
  RefreshCw,
  Send,
  MessageSquare,
  Bot,
} from 'lucide-react';
import {
  TimetableData,
  UserTimetablePresets,
  PresetSubject,
  PresetTeacher,
  SubjectTeacherLink,
} from './types';
import { getSubjectColorStyle, PRESET_COLORS } from './presetsService';
import { callGeminiDirectFallback } from './aiTimetableService';

interface AIFormatModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTimetable: TimetableData;
  presets: UserTimetablePresets;
  onApplyFormat: (
    formattedTimetable: TimetableData,
    updatedPresets: UserTimetablePresets,
    summaryText: string
  ) => void;
}

interface FormatResult {
  formattedTimetable: TimetableData;
  newSubjects: PresetSubject[];
  newTeachers: PresetTeacher[];
  newLinks: SubjectTeacherLink[];
  updatedPresets: UserTimetablePresets;
  changes: string[];
  aiComment?: string;
}

export const AIFormatModal: React.FC<AIFormatModalProps> = ({
  isOpen,
  onClose,
  currentTimetable,
  presets,
  onApplyFormat,
}) => {
  React.useEffect(() => {
    if (isOpen) {
      tracker.startTimer('timetable_ai_format', { category: 'timetable_ai' });
    } else {
      tracker.cancelTimer('timetable_ai_format');
    }
  }, [isOpen]);

  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<FormatResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chatFeedback, setChatFeedback] = useState('');
  const [chatHistory, setChatHistory] = useState<Array<{ role: 'user' | 'ai'; text: string }>>([]);

  if (!isOpen) return null;

  // Gọi Gemini AI thông qua hệ thống kết nối nhiều tầng
  const callGeminiAI = async (contents: any[]): Promise<string> => {
    // Tầng 1: executeLCAIApiCall từ TypeScript Service
    try {
      const text = await executeLCAIApiCall({
        contents,
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      });
      if (text && text.trim()) return text;
    } catch (err) {
      console.warn('LCAI call failed, falling back to direct:', err);
    }

    // Tầng 2: callGeminiDirectFallback
    return await callGeminiDirectFallback(contents, {
      temperature: 0.1,
    });
  };

  // Thuật toán dự phòng cục bộ khi AI ngoại tuyến hoặc chưa có key
  const runLocalFallbackFormat = (
    baseTimetable: TimetableData,
    basePresets: UserTimetablePresets
  ): FormatResult => {
    const rawWeeks = baseTimetable.weeks || {
      1: { grid: baseTimetable.grid || {}, dayData: baseTimetable.dayData || {} },
    };

    const existingSubjects = [...basePresets.subjects];
    const existingTeachers = [...basePresets.teachers];
    const existingLinks = [...basePresets.links];

    const normalizeStr = (s: string) =>
      s
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]/g, '');

    const COMMON_ABBREVIATIONS: Record<string, string> = {
      t: 'Toán',
      toan: 'Toán',
      toands: 'Toán',
      toanhh: 'Toán',
      v: 'Ngữ văn',
      van: 'Ngữ văn',
      nguvan: 'Ngữ văn',
      a: 'Tiếng Anh',
      anh: 'Tiếng Anh',
      ta: 'Tiếng Anh',
      tienganh: 'Tiếng Anh',
      e: 'Tiếng Anh',
      english: 'Tiếng Anh',
      l: 'Vật lý',
      ly: 'Vật lý',
      vatly: 'Vật lý',
      h: 'Hóa học',
      hoa: 'Hóa học',
      hoahoc: 'Hóa học',
      s: 'Sinh học',
      sinh: 'Sinh học',
      sinhhoc: 'Sinh học',
      su: 'Lịch sử',
      lichsu: 'Lịch sử',
      ls: 'Lịch sử',
      d: 'Địa lý',
      dia: 'Địa lý',
      diali: 'Địa lý',
      dl: 'Địa lý',
      tin: 'Tin học',
      tinhoc: 'Tin học',
      gdcd: 'GDCD',
      congdan: 'GDCD',
      td: 'Thể dục',
      theduc: 'Thể dục',
      cc: 'Chào cờ',
      chaoco: 'Chào cờ',
      sh: 'Sinh hoạt lớp',
      shl: 'Sinh hoạt lớp',
      sinhhoat: 'Sinh hoạt lớp',
      cn: 'Công nghệ',
      congnghe: 'Công nghệ',
      qp: 'Quốc phòng - An ninh',
      qp_an: 'Quốc phòng - An ninh',
    };

    const changes: string[] = [];
    const newlyAddedSubjects: PresetSubject[] = [];
    const newlyAddedTeachers: PresetTeacher[] = [];
    const newlyAddedLinks: SubjectTeacherLink[] = [];

    const standardizeSubjectName = (raw: string): string => {
      const clean = raw.trim();
      if (!clean) return '';
      const exact = existingSubjects.find(
        (s) => s.name.trim().toLowerCase() === clean.toLowerCase()
      );
      if (exact) return exact.name;

      const norm = normalizeStr(clean);
      if (COMMON_ABBREVIATIONS[norm]) {
        const mapped = COMMON_ABBREVIATIONS[norm];
        const matched = existingSubjects.find(
          (s) => s.name.trim().toLowerCase() === mapped.toLowerCase()
        );
        return matched ? matched.name : mapped;
      }

      const fuzzy = existingSubjects.find((s) => {
        const sNorm = normalizeStr(s.name);
        return (
          sNorm === norm ||
          (norm.length >= 3 && (sNorm.includes(norm) || norm.includes(sNorm)))
        );
      });
      if (fuzzy) return fuzzy.name;
      return clean;
    };

    const standardizeTeacherName = (raw: string, subjectName: string): string => {
      const clean = raw.trim();
      if (!clean) return '';

      const linkMatches = existingLinks.filter(
        (l) => l.subjectName.toLowerCase() === subjectName.toLowerCase()
      );
      for (const l of linkMatches) {
        const lNorm = normalizeStr(l.teacherName);
        const cNorm = normalizeStr(clean);
        if (lNorm === cNorm || (cNorm.length >= 2 && lNorm.includes(cNorm))) {
          return l.teacherName;
        }
      }

      const exact = existingTeachers.find(
        (t) => t.name.trim().toLowerCase() === clean.toLowerCase()
      );
      if (exact) return exact.name;

      const cleanNorm = normalizeStr(clean);
      const fuzzy = existingTeachers.find((t) => {
        const tNorm = normalizeStr(t.name);
        return (
          tNorm === cleanNorm ||
          (cleanNorm.length >= 3 && (tNorm.includes(cleanNorm) || cleanNorm.includes(tNorm)))
        );
      });
      if (fuzzy) return fuzzy.name;
      return clean;
    };

    const COLOR_PALETTE = PRESET_COLORS.map((c) => c.id);
    let colorIdx = 0;

    const newWeeks = JSON.parse(JSON.stringify(rawWeeks));

    Object.entries(newWeeks).forEach(([wNumStr, weekObj]: [string, any]) => {
      const grid = weekObj.grid || {};
      Object.entries(grid).forEach(([slotKey, item]: [string, any]) => {
        if (!item || (!item.subject && !item.teacher)) return;

        const rawSub = item.subject || '';
        const rawTea = item.teacher || '';

        const stdSub = standardizeSubjectName(rawSub);
        const stdTea = standardizeTeacherName(rawTea, stdSub);

        if (rawSub && stdSub && rawSub !== stdSub) {
          changes.push(`Tuần ${wNumStr} [${slotKey}]: Đổi môn "${rawSub}" → "${stdSub}"`);
        }
        if (rawTea && stdTea && rawTea !== stdTea) {
          changes.push(`Tuần ${wNumStr} [${slotKey}]: Đổi giáo viên "${rawTea}" → "${stdTea}"`);
        }

        item.subject = stdSub;
        item.teacher = stdTea;

        if (stdSub) {
          const hasSub = existingSubjects.some(
            (s) => s.name.trim().toLowerCase() === stdSub.toLowerCase()
          );
          if (!hasSub) {
            const assignedColor = COLOR_PALETTE[colorIdx % COLOR_PALETTE.length];
            colorIdx++;
            const newSub: PresetSubject = {
              id: `sub_ai_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
              name: stdSub,
              color: assignedColor,
            };
            existingSubjects.push(newSub);
            newlyAddedSubjects.push(newSub);
            changes.push(`Tự động tạo môn mới: "${stdSub}" (Màu: ${assignedColor})`);
          }
        }

        if (stdTea) {
          const hasTea = existingTeachers.some(
            (t) => t.name.trim().toLowerCase() === stdTea.toLowerCase()
          );
          if (!hasTea) {
            const newTea: PresetTeacher = {
              id: `tea_ai_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
              name: stdTea,
            };
            existingTeachers.push(newTea);
            newlyAddedTeachers.push(newTea);
            changes.push(`Tự động tạo giáo viên mới: "${stdTea}"`);
          }
        }

        if (stdSub && stdTea) {
          const hasLink = existingLinks.some(
            (l) =>
              l.subjectName.toLowerCase() === stdSub.toLowerCase() &&
              l.teacherName.toLowerCase() === stdTea.toLowerCase()
          );
          if (!hasLink) {
            const subObj = existingSubjects.find(
              (s) => s.name.toLowerCase() === stdSub.toLowerCase()
            );
            const teaObj = existingTeachers.find(
              (t) => t.name.toLowerCase() === stdTea.toLowerCase()
            );
            const newL: SubjectTeacherLink = {
              id: `link_ai_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
              subjectId: subObj?.id || '',
              subjectName: stdSub,
              teacherId: teaObj?.id || '',
              teacherName: stdTea,
              color: subObj?.color || 'blue',
            };
            existingLinks.push(newL);
            newlyAddedLinks.push(newL);
          }
        }
      });
    });

    const updatedTimetable: TimetableData = {
      ...baseTimetable,
      weeks: newWeeks,
    };

    const updatedPresets: UserTimetablePresets = {
      subjects: existingSubjects,
      teachers: existingTeachers,
      links: existingLinks,
    };

    return {
      formattedTimetable: updatedTimetable,
      newSubjects: newlyAddedSubjects,
      newTeachers: newlyAddedTeachers,
      newLinks: newlyAddedLinks,
      updatedPresets,
      changes,
      aiComment: 'Đã chuẩn hóa thông minh tên môn viết tắt, đồng nhất giáo viên và tự động tạo môn/GV mới.',
    };
  };

  // Chạy AI định dạng với Gemini
  const runAIFormat = async (userInstruction?: string) => {
    setIsProcessing(true);
    setError(null);

    const baseTimetable = result?.formattedTimetable || currentTimetable;
    const basePresets = result?.updatedPresets || presets;

    try {
      const weeksData = baseTimetable.weeks || {
        1: { grid: baseTimetable.grid || {}, dayData: baseTimetable.dayData || {} },
      };

      const systemPrompt = `Bạn là trợ lý AI chuyên gia định dạng thời khóa biểu thông minh cho LC Edu.
Nhiệm vụ:
1. Phân tích toàn bộ dữ liệu các tuần, các ô tiết học (slotKey dạng {dayIndex}-{period}-{slotNum}, ví dụ 0-morning-1 là Thứ Hai tiết 1 sáng).
2. Chuẩn hóa tên viết tắt (vd: "T", "Toán ĐS", "Toán HH" -> "Toán", "V" -> "Ngữ văn", "Anh" -> "Tiếng Anh", "L" -> "Vật lý", "H" -> "Hóa học", "S" -> "Sinh học", "Sử" -> "Lịch sử", "Địa" -> "Địa lý", "Tin" -> "Tin học", "GDCD" -> "GDCD", "CC" -> "Chào cờ", "SH" -> "Sinh hoạt lớp", "CN" -> "Công nghệ", "QP" -> "Quốc phòng - An ninh", "TD" -> "Thể dục").
3. NẾU MÔN HOẶC GIÁO VIÊN GẦN NHƯ TRÙNG KHỚP VỚI DANH SÁCH ĐÃ CÓ TRONG THƯ VIỆN PRESETS: ƯU TIÊN LẤY TÊN ĐÃ CÓ TRONG THƯ VIỆN.
4. ĐỒNG NHẤT TÊN GIÁO VIÊN: Nếu thấy cùng một giáo viên dạy nhiều môn hoặc xuất hiện ở các ô với tên hơi khác nhau (vd: "Th.Nam", "Nam", "Thầy Nam"), hãy đồng nhất về một tên chuẩn duy nhất.
5. TỰ ĐỘNG TẠO MÔN & GIÁO VIÊN MỚI: Nếu môn hoặc giáo viên chưa có trong thư viện, tự động thêm mới vào newSubjects và newTeachers, gán màu pastel nhạt (chọn trong: blue, emerald, purple, amber, rose, indigo, cyan, teal, sky, violet, fuchsia, lime, slate) để không làm trang web bị chói hoặc mất thẩm mỹ.
${userInstruction ? `6. YÊU CẦU ĐẶC BIỆT TỪ NGƯỜI DÙNG: "${userInstruction}". Hãy điều chỉnh dữ liệu thời khóa biểu chính xác theo yêu cầu này.` : ''}

Định dạng JSON trả về bắt buộc (CHỈ TRẢ VỀ JSON, KHÔNG KÈM GIẢI THÍCH NGOÀI JSON):
{
  "weeks": {
    "1": {
      "grid": {
        "0-morning-1": { "subject": "Chào cờ", "teacher": "BGH" },
        "0-morning-2": { "subject": "Toán", "teacher": "Thầy Nam" }
      }
    }
  },
  "newSubjects": [
    { "name": "Toán", "color": "blue" }
  ],
  "newTeachers": [
    { "name": "Thầy Nam" }
  ],
  "newLinks": [
    { "subjectName": "Toán", "teacherName": "Thầy Nam", "color": "blue" }
  ],
  "changes": [
    "Đổi 'T' thành 'Toán'",
    "Đồng nhất tên 'c.hoa' thành 'Cô Hoa'"
  ],
  "aiComment": "Nhận xét ngắn gọn của AI về kết quả đã sửa..."
}`;

      const payload = {
        currentTimetableTitle: baseTimetable.title,
        school: baseTimetable.school,
        gradeClass: baseTimetable.gradeClass,
        weeks: weeksData,
        existingPresets: {
          subjects: basePresets.subjects.map((s) => ({ name: s.name, color: s.color })),
          teachers: basePresets.teachers.map((t) => ({ name: t.name })),
          links: basePresets.links.map((l) => ({
            subject: l.subjectName,
            teacher: l.teacherName,
          })),
        },
        userInstruction: userInstruction || null,
      };

      const contents = [
        {
          role: 'user',
          parts: [
            { text: systemPrompt },
            { text: `Dữ liệu thời khóa biểu cần định dạng:\n${JSON.stringify(payload, null, 2)}` },
          ],
        },
      ];

      let rawResponse: string | null = null;
      try {
        rawResponse = await callGeminiAI(contents);
      } catch (callErr: any) {
        console.warn('Gemini AI call error, switching to smart local fallback:', callErr);
      }

      if (rawResponse && rawResponse.trim()) {
        const cleanJson = rawResponse
          .replace(/```json/gi, '')
          .replace(/```/g, '')
          .trim();
        const parsed = JSON.parse(cleanJson);

        if (parsed && parsed.weeks) {
          const mergedWeeks = { ...(baseTimetable.weeks || {}) };
          Object.entries(parsed.weeks).forEach(([wNum, wVal]: [string, any]) => {
            const existingW = mergedWeeks[Number(wNum)] || { grid: {}, dayData: {} };
            mergedWeeks[Number(wNum)] = {
              ...existingW,
              grid: { ...(existingW.grid || {}), ...(wVal.grid || {}) },
            };
          });

          const currentSubjects = [...basePresets.subjects];
          const newlyAddedSubs: PresetSubject[] = [];
          if (Array.isArray(parsed.newSubjects)) {
            parsed.newSubjects.forEach((ns: any) => {
              const name = (ns.name || '').trim();
              if (name && !currentSubjects.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
                const sub: PresetSubject = {
                  id: `sub_ai_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                  name,
                  color: ns.color || 'blue',
                };
                currentSubjects.push(sub);
                newlyAddedSubs.push(sub);
              }
            });
          }

          const currentTeachers = [...basePresets.teachers];
          const newlyAddedTeas: PresetTeacher[] = [];
          if (Array.isArray(parsed.newTeachers)) {
            parsed.newTeachers.forEach((nt: any) => {
              const name = (nt.name || '').trim();
              if (name && !currentTeachers.some((t) => t.name.toLowerCase() === name.toLowerCase())) {
                const tea: PresetTeacher = {
                  id: `tea_ai_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                  name,
                };
                currentTeachers.push(tea);
                newlyAddedTeas.push(tea);
              }
            });
          }

          const currentLinks = [...basePresets.links];
          const newlyAddedLinks: SubjectTeacherLink[] = [];
          if (Array.isArray(parsed.newLinks)) {
            parsed.newLinks.forEach((nl: any) => {
              const subName = (nl.subjectName || '').trim();
              const teaName = (nl.teacherName || '').trim();
              if (subName && teaName) {
                const hasLink = currentLinks.some(
                  (l) =>
                    l.subjectName.toLowerCase() === subName.toLowerCase() &&
                    l.teacherName.toLowerCase() === teaName.toLowerCase()
                );
                if (!hasLink) {
                  const sObj = currentSubjects.find(
                    (s) => s.name.toLowerCase() === subName.toLowerCase()
                  );
                  const tObj = currentTeachers.find(
                    (t) => t.name.toLowerCase() === teaName.toLowerCase()
                  );
                  const linkObj: SubjectTeacherLink = {
                    id: `link_ai_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                    subjectId: sObj?.id || '',
                    subjectName: subName,
                    teacherId: tObj?.id || '',
                    teacherName: teaName,
                    color: sObj?.color || 'blue',
                  };
                  currentLinks.push(linkObj);
                  newlyAddedLinks.push(linkObj);
                }
              }
            });
          }

          const updatedTkb: TimetableData = {
            ...baseTimetable,
            weeks: mergedWeeks,
          };

          const updatedPre: UserTimetablePresets = {
            subjects: currentSubjects,
            teachers: currentTeachers,
            links: currentLinks,
          };

          setResult({
            formattedTimetable: updatedTkb,
            newSubjects: newlyAddedSubs,
            newTeachers: newlyAddedTeas,
            newLinks: newlyAddedLinks,
            updatedPresets: updatedPre,
            changes: Array.isArray(parsed.changes) ? parsed.changes : ['Đã hoàn tất định dạng thông minh'],
            aiComment: parsed.aiComment || 'Gemini đã phân tích và chuẩn hóa thời khóa biểu theo đúng mong muốn của bạn.',
          });

          if (userInstruction) {
            setChatHistory((prev) => [
              ...prev,
              { role: 'user', text: userInstruction },
              { role: 'ai', text: parsed.aiComment || 'Đã cập nhật thời khóa biểu theo yêu cầu của bạn.' },
            ]);
            setChatFeedback('');
          }
          setIsProcessing(false);
          return;
        }
      }

      // Fallback cục bộ nếu AI không phản hồi JSON
      const fallbackResult = runLocalFallbackFormat(baseTimetable, basePresets);
      setResult(fallbackResult);
      if (userInstruction) {
        setChatHistory((prev) => [
          ...prev,
          { role: 'user', text: userInstruction },
          { role: 'ai', text: 'Đã hoàn tất chuẩn hóa dữ liệu dựa trên từ điển môn học và quy tắc giáo viên.' },
        ]);
        setChatFeedback('');
      }
      setIsProcessing(false);
    } catch (err: any) {
      console.error('AI format error:', err);
      // Tự động chuyển sang fallback thuật toán cục bộ để người dùng không gặp gián đoạn
      const fallbackResult = runLocalFallbackFormat(baseTimetable, basePresets);
      setResult(fallbackResult);
      setIsProcessing(false);
    }
  };

  const handleApply = () => {
    if (!result) return;
    tracker.endTimer('timetable_ai_format', { category: 'timetable_ai', completed: true, changes_count: result.changes.length });
    const summaryMsg = `Đã chuẩn hóa ${result.changes.length} chi tiết, tạo mới ${result.newSubjects.length} môn và ${result.newTeachers.length} giáo viên.`;
    onApplyFormat(result.formattedTimetable, result.updatedPresets, summaryMsg);
    onClose();
  };

  const handleSendChatFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatFeedback.trim();
    if (!text || isProcessing) return;
    runAIFormat(text);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-blue-50/90 to-indigo-50/90">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Sparkles size={16} className="text-amber-300" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <span>AI Định dạng Thời khóa biểu (Gemini)</span>
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-indigo-100 text-indigo-700">
                  Auto-Format &amp; Chat
                </span>
              </h3>
              <p className="text-[11px] text-slate-500">
                Tự động chuẩn hóa viết tắt, đồng nhất giáo viên &amp; tạo môn kèm màu pastel
              </p>
            </div>
          </div>
          <button
            type="button"
            data-track="timetable_ai_format_close_btn" data-track-category="timetable_ai" onClick={() => { tracker.cancelTimer('timetable_ai_format'); onClose(); }}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-white/80 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          {!result && !isProcessing && (
            <div className="space-y-3">
              <div className="p-3.5 bg-blue-50/60 border border-blue-200/80 rounded-xl space-y-2 text-xs text-slate-700">
                <span className="font-bold text-blue-900 flex items-center gap-1.5">
                  <Bot size={15} className="text-blue-600" />
                  <span>Các tính năng tự động của Gemini AI:</span>
                </span>
                <ul className="list-disc list-inside space-y-1.5 text-slate-600 text-[11px]">
                  <li>
                    <strong>Nhận diện viết tắt thông minh:</strong> Tự động phân tích các ký tự viết tắt hoặc viết đủ (vd: <em>T, V, Anh, Th.Nam, c.hoa...</em>) và chuẩn hóa đúng tên.
                  </li>
                  <li>
                    <strong>Ưu tiên thư viện người dùng:</strong> Nếu gần như trùng khớp với tên môn hoặc giáo viên bạn đã tạo, AI sẽ ưu tiên chuẩn hóa theo đúng tên trong thư viện.
                  </li>
                  <li>
                    <strong>Đồng nhất giáo viên liên môn:</strong> Nhận diện cùng một giáo viên dạy nhiều môn để thống nhất cách ghi tên trên toàn bộ thời khóa biểu.
                  </li>
                  <li>
                    <strong>Tự động tạo môn &amp; gán màu pastel:</strong> Tự động tạo môn mới, giáo viên mới và liên kết với bảng màu pastel nhạt thanh lịch.
                  </li>
                  <li>
                    <strong>Tương tác &amp; chỉnh sửa theo ý muốn:</strong> Bạn có thể yêu cầu AI làm lại hoặc chat bổ sung hướng dẫn mà không bị bắt buộc.
                  </li>
                </ul>
              </div>

              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => runAIFormat()}
                  className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles size={15} className="text-amber-300" />
                  <span>Bắt đầu AI phân tích &amp; định dạng</span>
                </button>
              </div>
            </div>
          )}

          {isProcessing && (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
              <RefreshCw size={30} className="animate-spin text-blue-600" />
              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-800 block">
                  Gemini đang phân tích toàn bộ thời khóa biểu...
                </span>
                <span className="text-[11px] text-slate-500 block">
                  Đang đối soát viết tắt, chuẩn hóa giáo viên và phân bổ màu sắc...
                </span>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {result && !isProcessing && (
            <div className="space-y-3.5 animate-in fade-in duration-150">
              {/* Stat summary */}
              <div className="grid grid-cols-3 gap-2">
                <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-lg text-center">
                  <span className="text-lg font-extrabold text-blue-700 block">
                    {result.changes.length}
                  </span>
                  <span className="text-[10px] font-bold text-blue-900 block mt-0.5">
                    Chi tiết chuẩn hóa
                  </span>
                </div>
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-center">
                  <span className="text-lg font-extrabold text-emerald-700 block">
                    {result.newSubjects.length}
                  </span>
                  <span className="text-[10px] font-bold text-emerald-900 block mt-0.5">
                    Môn mới tạo
                  </span>
                </div>
                <div className="p-2.5 bg-purple-50 border border-purple-200 rounded-lg text-center">
                  <span className="text-lg font-extrabold text-purple-700 block">
                    {result.newTeachers.length}
                  </span>
                  <span className="text-[10px] font-bold text-purple-900 block mt-0.5">
                    Giáo viên mới
                  </span>
                </div>
              </div>

              {/* AI Comment bubble */}
              {result.aiComment && (
                <div className="p-2.5 bg-indigo-50/70 border border-indigo-200/80 rounded-lg flex items-start gap-2">
                  <Bot size={15} className="text-indigo-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-indigo-950 font-medium leading-relaxed">
                    {result.aiComment}
                  </p>
                </div>
              )}

              {/* Newly created subjects */}
              {result.newSubjects.length > 0 && (
                <div className="space-y-1.5 p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                    <BookOpen size={12} className="text-blue-600" />
                    <span>Môn học mới được tạo tự động với màu sắc:</span>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {result.newSubjects.map((s) => {
                      const cStyle = getSubjectColorStyle(s.color);
                      return (
                        <span
                          key={s.id}
                          style={s.color?.startsWith('#') ? cStyle.style : undefined}
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border flex items-center gap-1 ${
                            !s.color?.startsWith('#') ? cStyle.className : 'bg-white border-slate-200 text-slate-800'
                          }`}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: cStyle.dotColor }}
                          />
                          <span>{s.name}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Newly created teachers */}
              {result.newTeachers.length > 0 && (
                <div className="space-y-1.5 p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                    <User size={12} className="text-emerald-600" />
                    <span>Giáo viên mới được thêm vào thư viện:</span>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {result.newTeachers.map((t) => (
                      <span
                        key={t.id}
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-800"
                      >
                        {t.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Log of changes */}
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-slate-700">Chi tiết các thay đổi:</span>
                <div className="max-h-36 overflow-y-auto space-y-1 p-2 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-mono text-slate-600">
                  {result.changes.length === 0 ? (
                    <div className="text-emerald-600 font-sans py-2 text-center font-medium">
                      ✓ Thời khóa biểu của bạn đã chuẩn xác, không có thay đổi nào.
                    </div>
                  ) : (
                    result.changes.map((c, idx) => (
                      <div key={idx} className="flex items-start gap-1.5">
                        <span className="text-blue-500 shrink-0">→</span>
                        <span>{c}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Chat history if any */}
              {chatHistory.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                    <MessageSquare size={12} className="text-indigo-600" />
                    <span>Lịch sử tinh chỉnh với AI:</span>
                  </span>
                  <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
                    {chatHistory.map((msg, i) => (
                      <div
                        key={i}
                        className={`p-2 rounded-lg text-xs leading-relaxed ${
                          msg.role === 'user'
                            ? 'bg-blue-50 border border-blue-200 text-blue-900 font-medium'
                            : 'bg-slate-100 border border-slate-200 text-slate-800'
                        }`}
                      >
                        <span className="font-bold text-[10px] uppercase block mb-0.5 text-slate-500">
                          {msg.role === 'user' ? 'Bạn yêu cầu:' : 'AI phản hồi:'}
                        </span>
                        {msg.text}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Chat feedback input for iterative refinement (Không bắt buộc) */}
              <form onSubmit={handleSendChatFeedback} className="pt-2 border-t border-slate-100 space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-700">
                  Chưa vừa ý? Chat với AI để sửa lại đúng ý (tùy chọn):
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={chatFeedback}
                    onChange={(e) => setChatFeedback(e.target.value)}
                    placeholder="vd: Môn Tin là Thầy Hùng, Tiết 1 thứ 2 là Chào cờ không có GV..."
                    className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 outline-none focus:bg-white focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={!chatFeedback.trim() || isProcessing}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1 shrink-0"
                    title="Gửi yêu cầu chỉnh sửa cho AI"
                  >
                    <Send size={12} />
                    <span>Gửi AI</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 transition-colors"
            >
              Hủy
            </button>
            {result && (
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setChatHistory([]);
                  runAIFormat();
                }}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 transition-colors flex items-center gap-1"
                title="Làm lại định dạng từ đầu"
              >
                <RefreshCw size={12} />
                <span>Làm lại từ đầu</span>
              </button>
            )}
          </div>

          {result && (
            <button
              type="button"
              onClick={handleApply}
              className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
            >
              <Check size={14} />
              <span>Áp dụng định dạng này</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Layers } from 'lucide-react';
import { ExamReader } from './ExamReader';
import {
  resolveExamStructure,
  type Question,
  type ExamStructure,
  type PassageContext,
  type ExamProctoringConfig,
  type AttachedExamDocument,
  type ExamDisplayMode,
  type ExamVariant,
  type VariantShuffleMode,
} from '../types';

interface RunnerTabProps {
  editorQuestions: Question[];
  editorTitle: string;
  editorGrade?: string;
  editorSubject?: string;
  matrixDuration: number;
  fullDuration: number;
  editorStructure?: ExamStructure;
  passages?: PassageContext[];
  proctoring?: ExamProctoringConfig;
  attachedDocument?: AttachedExamDocument | null;
  examDisplayMode?: ExamDisplayMode;
  examVariants?: ExamVariant[];
  variantShuffleMode?: VariantShuffleMode;
  linkedLessonId?: string;
  linkedLessonTitle?: string;
  onToast: (msg: string, isError?: boolean) => void;
  onBackToEditor?: () => void;
}

export const RunnerTab: React.FC<RunnerTabProps> = ({
  editorQuestions,
  editorTitle,
  editorGrade,
  editorSubject,
  matrixDuration,
  fullDuration,
  editorStructure,
  passages = [],
  proctoring,
  attachedDocument,
  examDisplayMode,
  examVariants,
  variantShuffleMode,
  linkedLessonId,
  linkedLessonTitle,
  onToast,
  onBackToEditor,
}) => {
  const [step, setStep] = useState<'mode-select' | 'sampling-select' | 'running'>('mode-select');
  const [selectedSampling, setSelectedSampling] = useState<'matrix' | 'full'>('matrix');
  const [selectedMode, setSelectedMode] = useState<'practice' | 'exam'>('practice');

  const struct = resolveExamStructure(editorStructure);
  const hasConfiguredCounts = Boolean(
    struct &&
      struct.counts &&
      Object.values(struct.counts).some((v) => Number(v) > 0)
  );

  const matrixCount = hasConfiguredCounts
    ? (Number(struct?.counts?.multiple) || 0) +
      (Number(struct?.counts?.truefalse) || 0) +
      (Number(struct?.counts?.short) || 0) +
      (Number(struct?.counts?.matching) || 0) +
      (Number(struct?.counts?.cloze) || 0) +
      (Number(struct?.counts?.ordering) || 0) +
      (Number(struct?.counts?.multiselect) || 0) +
      (Number(struct?.counts?.grouping) || 0) +
      (Number(struct?.counts?.error_identification) || 0) +
      (Number(struct?.counts?.essay) || 0)
    : editorQuestions.length;

  if (editorQuestions.length === 0) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center p-8 bg-white rounded-3xl border border-dashed border-slate-300 text-center space-y-4">
        <Layers className="w-12 h-12 text-slate-300 mx-auto" />
        <div>
          <h3 className="text-base font-black text-slate-800">Đề thi chưa có câu hỏi nào</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm">
            Vui lòng quay lại tab Soạn đề để thêm câu hỏi hoặc tải lên file JSON trước khi thử làm bài.
          </p>
        </div>
        {onBackToEditor && (
          <button
            type="button"
            onClick={onBackToEditor}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl transition-all cursor-pointer shadow-sm"
          >
            Quay lại trình soạn thảo
          </button>
        )}
      </div>
    );
  }

  // Bước 1 / 2: Chọn Chế độ làm bài (Luyện tập hoặc Thi thử)
  if (step === 'mode-select') {
    return (
      <div className="min-h-[60vh] flex flex-col justify-center items-center py-8 px-4 animate-in fade-in">
        <div className="w-full max-w-2xl bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6 md:p-8 text-center space-y-6">
          <div className="inline-flex items-center gap-1.5 bg-slate-100 px-3 py-1 rounded-md text-xs font-bold text-slate-700 tracking-wider uppercase">
            <span>Bước 1 / 2 • Chọn Chế Độ Làm Bài</span>
          </div>

          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Thử Nghiệm Phòng Thi</h2>
            <p className="text-slate-500 text-xs mt-1">
              Chọn phương thức kiểm tra đáp án trực tiếp hoặc đếm ngược như kỳ thi thực tế.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-4 text-left">
            <div
              onClick={() => {
                setSelectedMode('practice');
                setStep('sampling-select');
              }}
              className="p-4 rounded-xl border border-slate-200 hover:border-blue-500 bg-white hover:bg-slate-50/50 transition-all cursor-pointer group flex flex-col justify-between shadow-2xs hover:shadow-xs"
            >
              <div>
                <div className="w-10 h-10 bg-slate-100 group-hover:bg-blue-50 rounded-lg flex items-center justify-center mb-3 text-slate-700 group-hover:text-blue-600 transition-colors">
                  <BookOpen className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 mb-1">Chế độ Luyện tập</h3>
                <p className="text-slate-500 text-xs leading-relaxed mb-4">
                  Kiểm tra đáp án ngay sau khi chọn câu hỏi, xem lời giải chi tiết và thử nghiệm giao diện.
                </p>
              </div>
              <div className="flex items-center text-blue-600 font-bold text-xs">
                <span>Chọn Luyện tập</span>
                <span className="ml-1.5 group-hover:translate-x-1 transition-transform">→</span>
              </div>
            </div>

            <div
              onClick={() => {
                setSelectedMode('exam');
                setStep('sampling-select');
              }}
              className="p-4 rounded-xl border border-slate-200 hover:border-slate-800 bg-white hover:bg-slate-50/50 transition-all cursor-pointer group flex flex-col justify-between shadow-2xs hover:shadow-xs"
            >
              <div>
                <div className="w-10 h-10 bg-slate-100 group-hover:bg-slate-800 rounded-lg flex items-center justify-center mb-3 text-slate-700 group-hover:text-white transition-colors">
                  <Layers className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 mb-1">Chế độ Thi thử</h3>
                <p className="text-slate-500 text-xs leading-relaxed mb-4">
                  Mô phỏng kỳ thi thực tế với đồng hồ đếm ngược, khóa xem trước lời giải, nộp bài tính điểm.
                </p>
              </div>
              <div className="flex items-center text-slate-900 font-bold text-xs">
                <span>Chọn Thi thử</span>
                <span className="ml-1.5 group-hover:translate-x-1 transition-transform">→</span>
              </div>
            </div>
          </div>

          {onBackToEditor && (
            <button
              type="button"
              onClick={onBackToEditor}
              className="text-slate-500 hover:text-slate-800 font-semibold text-xs transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại trình soạn thảo</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // Bước 2 / 2: Chọn Cách kiểm tra (Ma trận hoặc Tất cả câu)
  if (step === 'sampling-select') {
    return (
      <div className="min-h-[60vh] flex flex-col justify-center items-center py-8 px-4 animate-in fade-in">
        <div className="w-full max-w-2xl bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6 md:p-8 text-center space-y-6">
          <div className="inline-flex items-center gap-1.5 bg-slate-100 px-3 py-1 rounded-md text-xs font-bold text-slate-700 tracking-wider uppercase">
            <span>Bước 2 / 2 • Chọn Cấu Trúc Đề</span>
          </div>

          <div>
            <div className="mb-2">
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                Đang chọn: {selectedMode === 'exam' ? 'Thi thử' : 'Luyện tập'}
              </span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Số Lượng Câu Hỏi Cần Chạy</h2>
            <p className="text-slate-500 text-xs mt-1">
              Bạn muốn kiểm tra theo ma trận rút gọn hay duyệt qua tất cả câu trong đề?
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-4 text-left">
            <div
              onClick={() => {
                setSelectedSampling('matrix');
                setStep('running');
              }}
              className="p-4 rounded-xl border border-slate-200 hover:border-blue-500 bg-white hover:bg-slate-50/50 transition-all cursor-pointer group flex flex-col justify-between shadow-2xs hover:shadow-xs"
            >
              <div>
                <div className="w-10 h-10 bg-slate-100 group-hover:bg-blue-50 rounded-lg flex items-center justify-center mb-3 text-slate-700 group-hover:text-blue-600 transition-colors">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div className="flex items-center justify-between mb-1 gap-1 flex-wrap">
                  <h3 className="text-sm font-bold text-slate-900">Theo ma trận đề</h3>
                  <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200/60">
                    {matrixCount} câu • {matrixDuration}p
                  </span>
                </div>
                <p className="text-slate-500 text-xs leading-relaxed mb-4">
                  Lọc số câu theo ma trận đề thi chuẩn. Thời gian làm bài theo cấu hình kiểm tra ({matrixDuration} phút).
                </p>
              </div>
              <div className="flex items-center text-blue-600 font-bold text-xs">
                <span>Vào làm bài</span>
                <span className="ml-1.5 group-hover:translate-x-1 transition-transform">→</span>
              </div>
            </div>

            <div
              onClick={() => {
                setSelectedSampling('full');
                setStep('running');
              }}
              className="p-4 rounded-xl border border-slate-200 hover:border-slate-800 bg-white hover:bg-slate-50/50 transition-all cursor-pointer group flex flex-col justify-between shadow-2xs hover:shadow-xs"
            >
              <div>
                <div className="w-10 h-10 bg-slate-100 group-hover:bg-slate-800 rounded-lg flex items-center justify-center mb-3 text-slate-700 group-hover:text-white transition-colors">
                  <Layers className="w-5 h-5" />
                </div>
                <div className="flex items-center justify-between mb-1 gap-1 flex-wrap">
                  <h3 className="text-sm font-bold text-slate-900">Toàn bộ câu hỏi</h3>
                  <span className="text-[11px] font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                    {editorQuestions.length} câu • {fullDuration}p
                  </span>
                </div>
                <p className="text-slate-500 text-xs leading-relaxed mb-4">
                  Làm toàn bộ {editorQuestions.length} câu hỏi có trong đề. Thời gian thi đầy đủ ({fullDuration} phút).
                </p>
              </div>
              <div className="flex items-center text-slate-900 font-bold text-xs">
                <span>Vào làm bài</span>
                <span className="ml-1.5 group-hover:translate-x-1 transition-transform">→</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStep('mode-select')}
            className="text-slate-500 hover:text-slate-800 font-semibold text-xs transition-colors cursor-pointer inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại chọn dạng làm bài</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <ExamReader
      quizTitle={editorTitle || 'Đề thi đang soạn thảo'}
      grade={editorGrade}
      subject={editorSubject}
      matrixDuration={matrixDuration}
      fullDuration={fullDuration}
      structure={editorStructure}
      allowAiSupport={editorStructure?.allowAiSupport ?? true}
      passages={passages}
      questions={editorQuestions}
      proctoring={proctoring}
      isStudentMode={false}
      attachedDocument={attachedDocument || undefined}
      examDisplayMode={examDisplayMode}
      examVariants={examVariants}
      variantShuffleMode={variantShuffleMode}
      linkedLessonId={linkedLessonId}
      linkedLessonTitle={linkedLessonTitle}
      initialSamplingMode={selectedSampling}
      initialRunnerMode={selectedMode}
      onBack={() => setStep('sampling-select')}
      onToast={onToast}
    />
  );
};

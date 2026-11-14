// src/edu/core/constants/index.ts
var SCHEMA_VERSION_LEGACY = 0;
var SCHEMA_VERSION_CANONICAL = 1;
var QUESTION_TYPES = [
  "single_choice",
  "multiple_choice",
  "true_false",
  "short_answer",
  "essay",
  "matching",
  "ordering",
  "fill_blank",
  "numeric",
  // Extensible types supported by engine
  "reading_comprehension",
  "listening",
  "speaking",
  "grouped",
  "code_programming"
];
var COGNITIVE_LEVELS = [
  "recognition",
  // Nhận biết
  "comprehension",
  // Thông hiểu
  "application",
  // Vận dụng
  "high_application"
  // Vận dụng cao
];
var EXAM_TYPES = [
  "regular",
  // 15-minute / mini test
  "periodic",
  // 45-minute periodic test
  "midterm",
  // Midterm exam
  "final",
  // Final semester exam
  "mock_thpt",
  // THPT national practice exam
  "gifted",
  // Gifted student exam
  "competency",
  // University competency test
  "custom"
  // Teacher-created custom test
];
var EXAM_VISIBILITIES = ["private", "classroom", "public"];
var MODERATION_STATUSES = [
  "draft",
  "pending_review",
  "approved",
  "rejected",
  "changes_requested",
  "archived"
];
var SESSION_STATUSES = [
  "created",
  "in_progress",
  "submitted",
  "grading",
  "graded",
  "expired",
  "cancelled"
];
var GRADING_METHODS = [
  "automatic",
  "manual",
  "ai_assisted",
  "hybrid"
];
var ASSIGNMENT_STATUSES = ["active", "closed", "archived"];
var CLASSROOM_ROLES = ["student", "class_monitor", "teaching_assistant"];
var EDU_ROLES = ["student", "teacher", "lecturer", "college_student"];
var USER_ROLES = ["user", "admin"];
var ADMIN_LEVELS = ["owner", "admin"];
var ERROR_CODES = [
  "VALIDATION_ERROR",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "RATE_LIMITED",
  "SESSION_EXPIRED",
  "SUBMISSION_CLOSED",
  "GRADING_UNAVAILABLE",
  "INTERNAL_ERROR"
];

// src/edu/core/schema/version.ts
function getSchemaVersion(data) {
  if (data && typeof data === "object" && "schemaVersion" in data) {
    const ver = data.schemaVersion;
    if (typeof ver === "number") {
      return ver;
    }
  }
  return SCHEMA_VERSION_LEGACY;
}
function isLegacySchema(data) {
  return getSchemaVersion(data) === SCHEMA_VERSION_LEGACY;
}
function isCanonicalSchema(data) {
  return getSchemaVersion(data) === SCHEMA_VERSION_CANONICAL;
}

// src/edu/core/errors/EduSpaceError.ts
var EduSpaceError = class _EduSpaceError extends Error {
  constructor(options) {
    super(options.message);
    this.name = "EduSpaceError";
    this.code = options.code;
    this.status = options.status;
    this.retryAllowed = options.retryAllowed;
    this.details = options.details ?? [];
    Object.setPrototypeOf(this, _EduSpaceError.prototype);
  }
  get httpStatus() {
    return this.status;
  }
  /**
   * Serializes error to the standard public API error response envelope.
   * Internal stack trace is deliberately excluded for security.
   */
  toResponse() {
    return {
      success: false,
      error: {
        code: this.code,
        message: this.message,
        details: this.details,
        retryAllowed: this.retryAllowed
      }
    };
  }
  // -----------------------------------------------------------------
  // Canonical Static Factory Helpers
  // -----------------------------------------------------------------
  static validationError(message = "D\u1EEF li\u1EC7u y\xEAu c\u1EA7u kh\xF4ng h\u1EE3p l\u1EC7 ho\u1EB7c thi\u1EBFu tr\u01B0\u1EDDng b\u1EAFt bu\u1ED9c.", details) {
    return new _EduSpaceError({
      code: "VALIDATION_ERROR",
      status: 400,
      message,
      retryAllowed: false,
      details
    });
  }
  static validation(message, details) {
    return _EduSpaceError.validationError(message, details);
  }
  static unauthenticated(message = "Phi\xEAn l\xE0m vi\u1EC7c \u0111\xE3 h\u1EBFt h\u1EA1n. Vui l\xF2ng \u0111\u0103ng nh\u1EADp l\u1EA1i.") {
    return new _EduSpaceError({
      code: "UNAUTHENTICATED",
      status: 401,
      message,
      retryAllowed: false
    });
  }
  static forbidden(message = "B\u1EA1n kh\xF4ng c\xF3 quy\u1EC1n th\u1EF1c hi\u1EC7n thao t\xE1c n\xE0y.") {
    return new _EduSpaceError({
      code: "FORBIDDEN",
      status: 403,
      message,
      retryAllowed: false
    });
  }
  static notFound(message = "T\xE0i nguy\xEAn y\xEAu c\u1EA7u kh\xF4ng t\u1ED3n t\u1EA1i tr\xEAn h\u1EC7 th\u1ED1ng.") {
    return new _EduSpaceError({
      code: "NOT_FOUND",
      status: 404,
      message,
      retryAllowed: false
    });
  }
  static conflict(message = "D\u1EEF li\u1EC7u \u0111\xE3 t\u1ED3n t\u1EA1i ho\u1EB7c tr\u1EA1ng th\xE1i t\xE0i nguy\xEAn b\u1ECB xung \u0111\u1ED9t.") {
    return new _EduSpaceError({
      code: "CONFLICT",
      status: 409,
      message,
      retryAllowed: false
    });
  }
  static rateLimited(message = "Thao t\xE1c qu\xE1 nhanh. Vui l\xF2ng th\u1EED l\u1EA1i sau gi\xE2y l\xE1t.") {
    return new _EduSpaceError({
      code: "RATE_LIMITED",
      status: 429,
      message,
      retryAllowed: true
    });
  }
  static sessionExpired(message = "Phi\xEAn l\xE0m b\xE0i \u0111\xE3 qu\xE1 th\u1EDDi gian quy \u0111\u1ECBnh v\xE0 \u0111\xE3 t\u1EF1 \u0111\u1ED9ng \u0111\xF3ng.") {
    return new _EduSpaceError({
      code: "SESSION_EXPIRED",
      status: 410,
      message,
      retryAllowed: false
    });
  }
  static submissionClosed(message = "B\xE0i thi ho\u1EB7c b\xE0i t\u1EADp n\xE0y \u0111\xE3 b\u1ECB kh\xF3a nh\u1EADn b\xE0i.") {
    return new _EduSpaceError({
      code: "SUBMISSION_CLOSED",
      status: 423,
      message,
      retryAllowed: false
    });
  }
  static gradingUnavailable(message = "H\u1EC7 th\u1ED1ng ch\u1EA5m \u0111i\u1EC3m t\u1EF1 \u0111\u1ED9ng \u0111ang b\u1EADn. Vui l\xF2ng th\u1EED l\u1EA1i sau.") {
    return new _EduSpaceError({
      code: "GRADING_UNAVAILABLE",
      status: 503,
      message,
      retryAllowed: true
    });
  }
  static internalError(message = "\u0110\xE3 x\u1EA3y ra l\u1ED7i m\xE1y ch\u1EE7 n\u1ED9i b\u1ED9. Vui l\xF2ng th\u1EED l\u1EA1i sau.") {
    return new _EduSpaceError({
      code: "INTERNAL_ERROR",
      status: 500,
      message,
      retryAllowed: true
    });
  }
  static internal(message) {
    return _EduSpaceError.internalError(message);
  }
  /**
   * Maps any unknown error safely to an EduSpaceError.
   */
  static fromUnknown(err) {
    if (err instanceof _EduSpaceError) {
      return err;
    }
    return _EduSpaceError.internalError();
  }
};

// src/edu/core/permissions/helpers.ts
function isOwner(user) {
  if (!user) return false;
  return user.codeId === "0000" && user.adminLevel === "owner";
}
function isAdmin(user) {
  if (!user) return false;
  return isOwner(user) || user.role === "admin";
}
function isTeacher(user) {
  if (!user) return false;
  if (isAdmin(user)) return true;
  return user.eduRole === "teacher" || user.eduRole === "lecturer";
}
function isStudent(user) {
  if (!user) return false;
  return user.eduRole === "student" || user.eduRole === "college_student" || !user.eduRole;
}
function canModeratePublicContent(user) {
  return isAdmin(user);
}
function canManageClassrooms(user) {
  return isTeacher(user);
}
function canEditExam(arg1, arg2) {
  let user;
  let creatorCodeId;
  if (arg1 && typeof arg1 === "object" && "role" in arg1 && "codeId" in arg1) {
    user = arg1;
    creatorCodeId = typeof arg2 === "string" ? arg2 : arg2?.creatorCodeId;
  } else {
    creatorCodeId = typeof arg1 === "string" ? arg1 : arg1?.creatorCodeId;
    user = arg2;
  }
  if (!user) return false;
  if (isAdmin(user)) return true;
  return user.codeId === creatorCodeId;
}
function canEditClassroom(arg1, arg2) {
  let user;
  let teacherCodeId;
  if (arg1 && typeof arg1 === "object" && "role" in arg1 && "codeId" in arg1) {
    user = arg1;
    teacherCodeId = typeof arg2 === "string" ? arg2 : arg2?.teacherCodeId;
  } else {
    teacherCodeId = typeof arg1 === "string" ? arg1 : arg1?.teacherCodeId;
    user = arg2;
  }
  if (!user) return false;
  if (isAdmin(user)) return true;
  return user.codeId === teacherCodeId;
}

// src/edu/core/normalizers/v2QuizAdapter.ts
var LEGACY_MATRIX_TYPES = {
  multiple: "single_choice",
  truefalse: "true_false",
  short: "short_answer",
  essay: "essay"
};
function buildLegacyMatrixBlueprint(examId, raw, quizData, sections, subjectId, grade, durationMinutes, totalPoints, createdAt) {
  const structure = quizData.examStructure || raw.examStructure;
  if (!structure?.enabled) return void 0;
  const sectionsByType = new Map(sections.map((section) => [section.questionType, section]));
  const matrixSections = Object.entries(LEGACY_MATRIX_TYPES).flatMap(([legacyType, questionType]) => {
    const section = sectionsByType.get(questionType);
    if (!section) return [];
    const requested = Number(structure.counts?.[legacyType]);
    if (!Number.isFinite(requested)) return [];
    const questionCount = Math.max(0, Math.min(section.questions.length, Math.floor(requested)));
    const totalSectionPoints = section.questions.reduce((sum, question) => sum + question.allocatedPoints, 0);
    const pointsPerQuestion = section.questions.length > 0 ? Number((totalSectionPoints / section.questions.length).toFixed(3)) : 0;
    return [{
      id: section.id,
      title: section.title,
      description: "Ma tr\u1EADn \u0111\u01B0\u1EE3c chuy\u1EC3n \u0111\u1ED5i t\u1EF1 \u0111\u1ED9ng t\u1EEB Edu Admin (V2).",
      sectionOrder: section.sectionOrder,
      required: questionCount > 0,
      totalPoints: Number((pointsPerQuestion * questionCount).toFixed(3)),
      questionType,
      questionSelection: {
        count: questionCount,
        pointsPerQuestion,
        strategy: structure.shuffleWithinType ? "random" : "fixed",
        questionIds: section.questions.map((question) => question.questionId)
      }
    }];
  });
  return {
    id: `legacy_matrix_${examId}`,
    schemaVersion: 1,
    title: `Ma tr\u1EADn \u0111\u1EC1 ${examId}`,
    description: "Ma tr\u1EADn \u0111\u1EC1 V2 \u0111\u01B0\u1EE3c d\xF9ng tr\u1EF1c ti\u1EBFp b\u1EDFi b\u1ED9 m\xE1y V3.",
    subjectId,
    grade,
    examType: "periodic",
    mode: "structured",
    durationMinutes,
    totalPoints,
    sections: matrixSections,
    creatorCodeId: raw.creatorUid || "0000",
    status: "active",
    createdAt,
    updatedAt: createdAt
  };
}
function mapLegacyQuestionType(v2Type, questionText, correctVal) {
  const t = (v2Type || "").toLowerCase();
  if (t === "multiple") {
    return "single_choice";
  }
  if (t === "truefalse") {
    return "true_false";
  }
  if (t === "short") {
    if (typeof correctVal === "number") return "numeric";
    if (typeof correctVal === "string" && !isNaN(parseFloat(correctVal.replace(",", ".")))) {
      return "numeric";
    }
    return "short_answer";
  }
  if (t === "essay") {
    return "essay";
  }
  return "single_choice";
}
function adaptLegacyV2Question(examId, rawQ, index, context) {
  const questionId = `${examId}_q_${index + 1}`;
  const versionId = `${questionId}_v1`;
  const canonicalType = mapLegacyQuestionType(rawQ.type, rawQ.question || rawQ.title || rawQ.prompt, rawQ.correct ?? rawQ.answer);
  const promptText = (rawQ.question || rawQ.title || rawQ.prompt || "").trim();
  let contentPayload = {};
  let gradingPayload = {};
  if (canonicalType === "single_choice") {
    const rawOpts = Array.isArray(rawQ.options) ? rawQ.options : Array.isArray(rawQ.choices) ? rawQ.choices : [];
    const options = rawOpts.map((opt, i) => ({
      id: `opt_${i}`,
      text: typeof opt === "string" ? opt : opt?.text || String(opt)
    }));
    contentPayload = { options, shuffleOptions: false };
    const correctVal = rawQ.correct !== void 0 ? rawQ.correct : rawQ.answer !== void 0 ? rawQ.answer : 0;
    const correctIdx = typeof correctVal === "number" ? correctVal : 0;
    gradingPayload = { correctOptionId: `opt_${correctIdx}` };
  } else if (canonicalType === "true_false") {
    const rawItems = Array.isArray(rawQ.items) ? rawQ.items : Array.isArray(rawQ.options) ? rawQ.options : [];
    const items = rawItems.map((item, i) => ({
      id: `item_${i}`,
      text: typeof item === "string" ? item : item?.text || item?.content || String(item)
    }));
    contentPayload = { items };
    const rawCorrectArr = Array.isArray(rawQ.correctAnswers) ? rawQ.correctAnswers : Array.isArray(rawQ.correct) ? rawQ.correct : [];
    const correctMap = {};
    items.forEach((item, idx) => {
      const rawItem = rawItems[idx];
      if (typeof rawItem === "object" && rawItem !== null && typeof rawItem.isCorrect === "boolean") {
        correctMap[item.id] = rawItem.isCorrect;
      } else if (rawCorrectArr.length > 0) {
        correctMap[item.id] = !!rawCorrectArr[idx];
      } else {
        correctMap[item.id] = true;
      }
    });
    gradingPayload = {
      correctAnswers: correctMap,
      partialScoreLadder: [0.1, 0.25, 0.5, 1]
    };
  } else if (canonicalType === "numeric") {
    contentPayload = { placeholder: "Nh\u1EADp k\u1EBFt qu\u1EA3 s\u1ED1..." };
    const numVal = rawQ.correct !== void 0 ? rawQ.correct : rawQ.answer;
    const parsedNum = typeof numVal === "number" ? numVal : parseFloat(String(numVal || "0").replace(",", "."));
    gradingPayload = {
      exactValue: isNaN(parsedNum) ? 0 : parsedNum,
      tolerance: 0.01
    };
  } else if (canonicalType === "short_answer") {
    contentPayload = { placeholder: "Nh\u1EADp c\xE2u tr\u1EA3 l\u1EDDi ng\u1EAFn..." };
    const ansVal = rawQ.correct !== void 0 ? rawQ.correct : rawQ.answer !== void 0 ? rawQ.answer : "";
    gradingPayload = {
      acceptableAnswers: [String(ansVal || "").trim()],
      caseSensitive: false,
      trimWhitespace: true
    };
  } else if (canonicalType === "essay") {
    contentPayload = { minWords: 0 };
    gradingPayload = { rubricCriteria: [] };
  }
  const version = {
    id: versionId,
    schemaVersion: SCHEMA_VERSION_CANONICAL,
    questionId,
    versionNumber: 1,
    content: {
      prompt: promptText,
      payload: contentPayload
    },
    gradingConfig: {
      payload: gradingPayload,
      explanation: rawQ.explanation || rawQ.explain || void 0
    },
    changeSummary: "Auto-adapted from legacy V2 quiz",
    createdByCodeId: "0000",
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  const question = {
    id: questionId,
    schemaVersion: SCHEMA_VERSION_CANONICAL,
    authorCodeId: "0000",
    type: canonicalType,
    subjectId: context?.subjectId || "chung",
    grade: context?.grade || 12,
    learningObjectiveIds: [],
    cognitiveLevel: "comprehension",
    difficultyScore: 3,
    tags: [],
    currentVersionId: versionId,
    currentVersionNumber: 1,
    activeVersion: version,
    status: "approved",
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  return { question, version };
}
function adaptLegacyV2Quiz(id, raw) {
  const qd = raw.quizData || raw;
  const rawQuestions = Array.isArray(qd.questions) ? qd.questions : Array.isArray(raw.questions) ? raw.questions : [];
  let durationMinutes = 45;
  if (typeof raw.duration === "number" && raw.duration > 0) {
    durationMinutes = raw.duration;
  } else if (typeof qd.config?.testDuration === "number" && qd.config.testDuration > 0) {
    durationMinutes = Math.max(1, Math.round(qd.config.testDuration / 60));
  } else if (typeof raw.config?.testDuration === "number" && raw.config.testDuration > 0) {
    durationMinutes = Math.max(1, Math.round(raw.config.testDuration / 60));
  }
  const subjectStr = String(raw.subject || qd.examInfo?.subject || raw.examInfo?.subject || "chung").trim().toLowerCase();
  let gradeNum = 12;
  const rawGrade = raw.grade || qd.examInfo?.grade || raw.examInfo?.grade || raw.class;
  if (rawGrade) {
    const matched = String(rawGrade).match(/\d+/);
    if (matched) gradeNum = parseInt(matched[0], 10);
  }
  const sectionMap = /* @__PURE__ */ new Map();
  let calculatedSumPoints = 0;
  rawQuestions.forEach((q, idx) => {
    const qType = mapLegacyQuestionType(q.type, q.question || q.title || q.prompt, q.correct ?? q.answer);
    if (!sectionMap.has(qType)) {
      sectionMap.set(qType, []);
    }
    const rawPoints = typeof q.points === "number" && q.points > 0 ? q.points : typeof q.score === "number" && q.score > 0 ? q.score : 0.25;
    const points = Number(rawPoints.toFixed(3));
    calculatedSumPoints += points;
    sectionMap.get(qType).push({
      questionId: `${id}_q_${idx + 1}`,
      questionVersionId: `${id}_q_${idx + 1}_v1`,
      allocatedPoints: points,
      orderIndex: idx
    });
  });
  const sections = [];
  let secIndex = 1;
  for (const [qType, qList] of sectionMap.entries()) {
    let sectionTitle = "Ph\u1EA7n I: Tr\u1EAFc nghi\u1EC7m l\u1EF1a ch\u1ECDn";
    if (qType === "true_false") sectionTitle = `Ph\u1EA7n ${secIndex}: Tr\u1EAFc nghi\u1EC7m \u0110\xFAng / Sai`;
    else if (qType === "numeric" || qType === "short_answer") sectionTitle = `Ph\u1EA7n ${secIndex}: Tr\u1EA3 l\u1EDDi ng\u1EAFn / S\u1ED1 h\u1ECDc`;
    else if (qType === "essay") sectionTitle = `Ph\u1EA7n ${secIndex}: T\u1EF1 lu\u1EADn`;
    else sectionTitle = `Ph\u1EA7n ${secIndex}: Tr\u1EAFc nghi\u1EC7m (${qType})`;
    sections.push({
      id: `sec_legacy_${secIndex}`,
      title: sectionTitle,
      sectionOrder: secIndex,
      questionType: qType,
      questions: qList
    });
    secIndex++;
  }
  if (sections.length === 0) {
    sections.push({
      id: "sec_legacy_1",
      title: "Ph\u1EA7n thi",
      sectionOrder: 1,
      questionType: "single_choice",
      questions: []
    });
  }
  const totalPoints = calculatedSumPoints > 0 ? Number(calculatedSumPoints.toFixed(2)) : 10;
  let createdAtStr = (/* @__PURE__ */ new Date()).toISOString();
  if (raw.createdAt) {
    if (typeof raw.createdAt.toDate === "function") {
      createdAtStr = raw.createdAt.toDate().toISOString();
    } else if (typeof raw.createdAt === "string") {
      createdAtStr = raw.createdAt;
    }
  }
  const blueprint = buildLegacyMatrixBlueprint(
    id,
    raw,
    qd,
    sections,
    subjectStr,
    gradeNum,
    durationMinutes,
    totalPoints,
    createdAtStr
  );
  return {
    id,
    schemaVersion: SCHEMA_VERSION_CANONICAL,
    title: raw.title || qd.title || id,
    description: raw.description || qd.examInfo?.examName || "",
    subjectId: subjectStr,
    grade: gradeNum,
    examType: "periodic",
    durationMinutes,
    totalPoints,
    sections,
    mode: blueprint ? "structured" : "full",
    blueprint,
    visibility: raw.visibility || "public",
    moderationStatus: raw.visibility === "public" ? "approved" : "draft",
    creatorCodeId: raw.creatorUid || "0000",
    targetClassroomIds: Array.isArray(raw.targetClassrooms) ? raw.targetClassrooms : void 0,
    policy: {
      shuffleQuestions: false,
      shuffleOptions: false,
      maxAttempts: 0,
      allowReviewAfterSubmit: true,
      showExplanationsImmediately: true,
      requireContinuousFocus: false,
      allowRetake: true
    },
    status: "active",
    createdAt: createdAtStr,
    updatedAt: createdAtStr
  };
}
function adaptLegacyV2QuizBundle(id, raw) {
  const nativeV3Bundle = raw.eduspaceV3;
  if (nativeV3Bundle?.exam) {
    const questions2 = [];
    const versions2 = [];
    for (const entry of Array.isArray(nativeV3Bundle.questions) ? nativeV3Bundle.questions : []) {
      if (entry?.question) questions2.push(entry.question);
      if (entry?.version) versions2.push(entry.version);
    }
    const exam2 = {
      ...nativeV3Bundle.exam,
      title: raw.title || nativeV3Bundle.exam.title,
      description: raw.description || nativeV3Bundle.exam.description,
      subjectId: raw.subject || nativeV3Bundle.exam.subjectId,
      grade: Number(raw.grade || nativeV3Bundle.exam.grade),
      durationMinutes: Number(raw.duration || nativeV3Bundle.exam.durationMinutes),
      visibility: raw.visibility || nativeV3Bundle.exam.visibility,
      targetClassroomIds: Array.isArray(raw.targetClassrooms) ? raw.targetClassrooms : nativeV3Bundle.exam.targetClassroomIds,
      status: raw.status || nativeV3Bundle.exam.status
    };
    return {
      exam: exam2,
      questions: questions2,
      versions: versions2
    };
  }
  const exam = adaptLegacyV2Quiz(id, raw);
  const qd = raw.quizData || raw;
  const rawQuestions = Array.isArray(qd.questions) ? qd.questions : Array.isArray(raw.questions) ? raw.questions : [];
  const questions = [];
  const versions = [];
  rawQuestions.forEach((rawQ, idx) => {
    const { question, version } = adaptLegacyV2Question(id, rawQ, idx, {
      subjectId: exam.subjectId,
      grade: exam.grade
    });
    questions.push(question);
    versions.push(version);
  });
  return { exam, questions, versions };
}

// src/edu/core/normalizers/v2AttemptAdapter.ts
function adaptLegacyV2Attempt(id, raw) {
  const studentCodeId = raw.studentUid || "anonymous";
  const studentNdidRaw = raw.studentNdid || studentCodeId;
  const studentDisplayName = raw.studentName || "H\u1ECDc sinh";
  const examId = raw.quizId || "legacy-exam";
  const totalScore = typeof raw.score === "number" ? raw.score : 0;
  const totalQ = typeof raw.totalQuestions === "number" && raw.totalQuestions > 0 ? raw.totalQuestions : 40;
  const maxScore = 10;
  const percentage = Math.min(100, Math.max(0, totalScore / maxScore * 100));
  let submittedAtStr = (/* @__PURE__ */ new Date()).toISOString();
  if (raw.submittedAt) {
    if (typeof raw.submittedAt === "string") {
      submittedAtStr = raw.submittedAt;
    } else if (typeof raw.submittedAt.toDate === "function") {
      submittedAtStr = raw.submittedAt.toDate().toISOString();
    }
  } else if (raw.timestamp) {
    if (typeof raw.timestamp === "number") {
      submittedAtStr = new Date(raw.timestamp).toISOString();
    } else if (typeof raw.timestamp.toDate === "function") {
      submittedAtStr = raw.timestamp.toDate().toISOString();
    } else if (typeof raw.timestamp === "string") {
      submittedAtStr = raw.timestamp;
    }
  } else if (raw.createdAt) {
    if (typeof raw.createdAt === "string") {
      submittedAtStr = raw.createdAt;
    } else if (typeof raw.createdAt.toDate === "function") {
      submittedAtStr = raw.createdAt.toDate().toISOString();
    }
  }
  return {
    id,
    schemaVersion: SCHEMA_VERSION_CANONICAL,
    sessionId: id,
    examId,
    assignmentId: null,
    classroomId: null,
    studentCodeId,
    studentNdid: studentNdidRaw,
    // RAW STRING PRESERVED
    studentDisplayName,
    totalScore,
    maxScore,
    percentage,
    passed: totalScore >= 5,
    sectionScores: [
      {
        sectionId: "sec_legacy_overall",
        sectionTitle: raw.quizTitle || "\u0110i\u1EC3m t\u1ED5ng h\u1EE3p",
        score: totalScore,
        maxScore
      }
    ],
    attemptNumber: 1,
    startedAt: submittedAtStr,
    submittedAt: submittedAtStr,
    durationSeconds: 2700,
    status: "final",
    publishedToStudent: true,
    publishedAt: submittedAtStr,
    createdAt: submittedAtStr,
    updatedAt: submittedAtStr
  };
}

// src/edu/core/normalizers/v2ClassroomAdapter.ts
function adaptLegacyV2Classroom(id, raw) {
  const teacherCodeId = raw.creatorUid || "0000";
  const studentUids = Array.isArray(raw.studentUids) ? raw.studentUids : [];
  let createdAtStr = (/* @__PURE__ */ new Date()).toISOString();
  if (raw.createdAt) {
    if (typeof raw.createdAt === "string") {
      createdAtStr = raw.createdAt;
    } else if (typeof raw.createdAt.toDate === "function") {
      createdAtStr = raw.createdAt.toDate().toISOString();
    }
  }
  return {
    id,
    schemaVersion: SCHEMA_VERSION_CANONICAL,
    className: raw.className || `L\u1EDBp h\u1ECDc ${id}`,
    grade: 12,
    // Default fallback
    schoolYear: "2025-2026",
    teacherCodeId,
    joinCode: id,
    // In V2, document ID is the 6-digit joinCode
    allowSelfEnrollment: true,
    memberCount: studentUids.length,
    status: "active",
    createdAt: createdAtStr,
    updatedAt: createdAtStr
  };
}
function adaptLegacyV2ClassroomMembers(classroomId, raw) {
  const studentUids = Array.isArray(raw.studentUids) ? raw.studentUids : [];
  const studentNdids = Array.isArray(raw.studentNdids) ? raw.studentNdids : [];
  const studentNames = Array.isArray(raw.studentNames) ? raw.studentNames : [];
  const members = studentUids.map((uid, index) => {
    const rawNdid = studentNdids[index] || uid;
    const displayName = studentNames[index] || rawNdid;
    return {
      id: `${classroomId}_${uid}`,
      schemaVersion: SCHEMA_VERSION_CANONICAL,
      classroomId,
      studentCodeId: uid,
      cachedNdid: rawNdid,
      // RAW STRING PRESERVED
      cachedDisplayName: displayName,
      roleInClass: "student",
      joinedAt: (/* @__PURE__ */ new Date()).toISOString(),
      status: "active",
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  });
  return members;
}
function adaptLegacyV2ClassroomBundle(id, raw) {
  const classroom = adaptLegacyV2Classroom(id, raw);
  const members = adaptLegacyV2ClassroomMembers(id, raw);
  return { classroom, members };
}

// src/edu/core/normalizers/normalizers.ts
function normalizeQuestion(id, raw, context) {
  if (!raw || typeof raw !== "object") {
    throw EduSpaceError.validationError(`Invalid question data for id '${id}': expected non-null object`);
  }
  const rawObj = raw;
  if (isLegacySchema(rawObj) || !rawObj.schemaVersion) {
    const { question } = adaptLegacyV2Question(context?.examId || "legacy", rawObj, context?.index ?? 0, {
      subjectId: context?.subjectId,
      grade: context?.grade
    });
    return question;
  }
  const prompt = rawObj.prompt || rawObj.activeVersion?.content?.prompt || rawObj.content?.prompt;
  if (!prompt && !rawObj.type) {
    throw EduSpaceError.validationError(`Question '${id}' is missing required fields (prompt/type)`);
  }
  const questionType = rawObj.type || "single_choice";
  return {
    id: String(rawObj.id || id),
    schemaVersion: SCHEMA_VERSION_CANONICAL,
    questionBankId: rawObj.questionBankId ? String(rawObj.questionBankId) : void 0,
    authorCodeId: String(rawObj.authorCodeId || "0000"),
    type: questionType,
    subjectId: String(rawObj.subjectId || context?.subjectId || "chung"),
    grade: Number(rawObj.grade || context?.grade || 12),
    curriculumId: rawObj.curriculumId ? String(rawObj.curriculumId) : void 0,
    textbookSetId: rawObj.textbookSetId ? String(rawObj.textbookSetId) : void 0,
    topicId: rawObj.topicId ? String(rawObj.topicId) : void 0,
    learningObjectiveIds: Array.isArray(rawObj.learningObjectiveIds) ? rawObj.learningObjectiveIds.map(String) : [],
    cognitiveLevel: rawObj.cognitiveLevel || "comprehension",
    difficultyScore: Number(rawObj.difficultyScore || 3),
    tags: Array.isArray(rawObj.tags) ? rawObj.tags.map(String) : [],
    currentVersionId: String(rawObj.currentVersionId || `${id}_v1`),
    currentVersionNumber: Number(rawObj.currentVersionNumber || 1),
    activeVersion: rawObj.activeVersion,
    status: rawObj.status || "approved",
    createdAt: String(rawObj.createdAt || (/* @__PURE__ */ new Date()).toISOString()),
    updatedAt: String(rawObj.updatedAt || (/* @__PURE__ */ new Date()).toISOString())
  };
}
function normalizeExam(id, raw) {
  if (!raw || typeof raw !== "object") {
    throw EduSpaceError.validationError(`Invalid exam data for id '${id}': expected non-null object`);
  }
  const rawObj = raw;
  if (isLegacySchema(rawObj) || rawObj.quizData || rawObj.config?.examLayout) {
    return adaptLegacyV2Quiz(id, rawObj);
  }
  if (!rawObj.title) {
    throw EduSpaceError.validationError(`Exam '${id}' is missing required field 'title'`);
  }
  return {
    id: String(rawObj.id || id),
    schemaVersion: SCHEMA_VERSION_CANONICAL,
    title: String(rawObj.title),
    description: String(rawObj.description || ""),
    subjectId: String(rawObj.subjectId || "chung"),
    grade: Number(rawObj.grade || 12),
    curriculumId: rawObj.curriculumId ? String(rawObj.curriculumId) : void 0,
    textbookSetId: rawObj.textbookSetId ? String(rawObj.textbookSetId) : void 0,
    blueprintId: rawObj.blueprintId ? String(rawObj.blueprintId) : void 0,
    examType: rawObj.examType || "periodic",
    durationMinutes: Number(rawObj.durationMinutes || 45),
    totalPoints: Number(rawObj.totalPoints || 10),
    passPoints: rawObj.passPoints ? Number(rawObj.passPoints) : void 0,
    sections: Array.isArray(rawObj.sections) ? rawObj.sections : [],
    visibility: rawObj.visibility || "public",
    moderationStatus: rawObj.moderationStatus || (rawObj.visibility === "public" ? "approved" : "draft"),
    creatorCodeId: String(rawObj.creatorCodeId || rawObj.creatorUid || "0000"),
    targetClassroomIds: Array.isArray(rawObj.targetClassroomIds) ? rawObj.targetClassroomIds.map(String) : void 0,
    policy: {
      shuffleQuestions: !!rawObj.policy?.shuffleQuestions,
      shuffleOptions: !!rawObj.policy?.shuffleOptions,
      maxAttempts: Number(rawObj.policy?.maxAttempts ?? 0),
      allowReviewAfterSubmit: rawObj.policy?.allowReviewAfterSubmit ?? rawObj.policy?.allowReview ?? true,
      showExplanationsImmediately: rawObj.policy?.showExplanationsImmediately ?? true,
      requireContinuousFocus: !!rawObj.policy?.requireContinuousFocus,
      allowRetake: rawObj.policy?.allowRetake ?? true
    },
    stats: rawObj.stats,
    status: rawObj.status || "active",
    createdAt: String(rawObj.createdAt || (/* @__PURE__ */ new Date()).toISOString()),
    updatedAt: String(rawObj.updatedAt || (/* @__PURE__ */ new Date()).toISOString())
  };
}
function normalizeClassroom(id, raw) {
  if (!raw || typeof raw !== "object") {
    throw EduSpaceError.validationError(`Invalid classroom data for id '${id}': expected non-null object`);
  }
  const rawObj = raw;
  if (isLegacySchema(rawObj) || Array.isArray(rawObj.studentUids)) {
    return adaptLegacyV2Classroom(id, rawObj);
  }
  if (!rawObj.className) {
    throw EduSpaceError.validationError(`Classroom '${id}' is missing required field 'className'`);
  }
  return {
    id: String(rawObj.id || id),
    schemaVersion: SCHEMA_VERSION_CANONICAL,
    className: String(rawObj.className),
    subjectId: rawObj.subjectId ? String(rawObj.subjectId) : void 0,
    grade: Number(rawObj.grade || 12),
    schoolYear: String(rawObj.schoolYear || "2025-2026"),
    schoolName: rawObj.schoolName ? String(rawObj.schoolName) : void 0,
    teacherCodeId: String(rawObj.teacherCodeId || rawObj.creatorUid || "0000"),
    joinCode: String(rawObj.joinCode || id),
    allowSelfEnrollment: rawObj.allowSelfEnrollment ?? true,
    memberCount: Number(rawObj.memberCount || 0),
    status: rawObj.status || "active",
    createdAt: String(rawObj.createdAt || (/* @__PURE__ */ new Date()).toISOString()),
    updatedAt: String(rawObj.updatedAt || (/* @__PURE__ */ new Date()).toISOString())
  };
}
function normalizeAssignment(id, raw) {
  if (!raw || typeof raw !== "object") {
    throw EduSpaceError.validationError(`Invalid assignment data for id '${id}': expected non-null object`);
  }
  const rawObj = raw;
  if (!rawObj.examId || !rawObj.classroomId) {
    throw EduSpaceError.validationError(`Assignment '${id}' is missing required fields (examId/classroomId)`);
  }
  return {
    id: String(rawObj.id || id),
    schemaVersion: SCHEMA_VERSION_CANONICAL,
    examId: String(rawObj.examId),
    teacherCodeId: String(rawObj.teacherCodeId || "0000"),
    classroomId: String(rawObj.classroomId),
    targetStudentCodeIds: Array.isArray(rawObj.targetStudentCodeIds) ? rawObj.targetStudentCodeIds.map(String) : void 0,
    openTime: rawObj.openTime ? String(rawObj.openTime) : null,
    deadlineTime: rawObj.deadlineTime ? String(rawObj.deadlineTime) : null,
    timeLimitOverrideMinutes: rawObj.timeLimitOverrideMinutes ? Number(rawObj.timeLimitOverrideMinutes) : null,
    attemptLimit: Number(rawObj.attemptLimit ?? 1),
    isLocked: !!rawObj.isLocked,
    visibility: rawObj.visibility || "classroom",
    moderationStatus: rawObj.moderationStatus || "approved",
    titleOverride: rawObj.titleOverride ? String(rawObj.titleOverride) : void 0,
    instructions: rawObj.instructions ? String(rawObj.instructions) : void 0,
    status: rawObj.status || "active",
    createdAt: String(rawObj.createdAt || (/* @__PURE__ */ new Date()).toISOString()),
    updatedAt: String(rawObj.updatedAt || (/* @__PURE__ */ new Date()).toISOString())
  };
}
function normalizeResult(id, raw) {
  if (!raw || typeof raw !== "object") {
    throw EduSpaceError.validationError(`Invalid result data for id '${id}': expected non-null object`);
  }
  const rawObj = raw;
  if (isLegacySchema(rawObj) || rawObj.studentUid || typeof rawObj.correctAnswers === "number") {
    return adaptLegacyV2Attempt(id, rawObj);
  }
  if (typeof rawObj.totalScore !== "number") {
    throw EduSpaceError.validationError(`Result '${id}' is missing required field 'totalScore'`);
  }
  return {
    id: String(rawObj.id || id),
    schemaVersion: SCHEMA_VERSION_CANONICAL,
    sessionId: String(rawObj.sessionId || id),
    examId: String(rawObj.examId || "unknown-exam"),
    assignmentId: rawObj.assignmentId ? String(rawObj.assignmentId) : null,
    classroomId: rawObj.classroomId ? String(rawObj.classroomId) : null,
    studentCodeId: String(rawObj.studentCodeId || "0000"),
    studentNdid: String(rawObj.studentNdid || rawObj.studentCodeId || "unknown"),
    // RAW STRING PRESERVED
    studentDisplayName: String(rawObj.studentDisplayName || "H\u1ECDc sinh"),
    totalScore: Number(rawObj.totalScore),
    maxScore: Number(rawObj.maxScore || 10),
    percentage: Number(rawObj.percentage || rawObj.totalScore / (rawObj.maxScore || 10) * 100),
    passed: rawObj.passed ?? rawObj.totalScore >= 5,
    sectionScores: Array.isArray(rawObj.sectionScores) ? rawObj.sectionScores : [],
    attemptNumber: Number(rawObj.attemptNumber || 1),
    startedAt: String(rawObj.startedAt || (/* @__PURE__ */ new Date()).toISOString()),
    submittedAt: String(rawObj.submittedAt || (/* @__PURE__ */ new Date()).toISOString()),
    durationSeconds: Number(rawObj.durationSeconds || 2700),
    status: rawObj.status || "final",
    publishedToStudent: rawObj.publishedToStudent ?? true,
    publishedAt: rawObj.publishedAt ? String(rawObj.publishedAt) : null,
    createdAt: String(rawObj.createdAt || (/* @__PURE__ */ new Date()).toISOString()),
    updatedAt: String(rawObj.updatedAt || (/* @__PURE__ */ new Date()).toISOString())
  };
}

// src/edu/core/repositories/memoryRepository.ts
function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}
var MemorySubjectRepository = class {
  constructor() {
    this.items = /* @__PURE__ */ new Map();
  }
  async getById(id) {
    const item = this.items.get(id);
    return item ? deepClone(item) : null;
  }
  async list() {
    return Array.from(this.items.values()).map(deepClone);
  }
  async create(subject) {
    this.items.set(subject.id, deepClone(subject));
  }
  async update(id, updates) {
    const item = this.items.get(id);
    if (!item) return;
    this.items.set(id, { ...item, ...deepClone(updates) });
  }
  clear() {
    this.items.clear();
  }
};
var MemoryQuestionRepository = class {
  constructor() {
    this.questions = /* @__PURE__ */ new Map();
    this.versions = /* @__PURE__ */ new Map();
  }
  async getById(id) {
    const q = this.questions.get(id);
    return q ? deepClone(q) : null;
  }
  async getVersion(questionId, versionId) {
    const qVersions = this.versions.get(questionId);
    if (!qVersions) return null;
    const v = qVersions.get(versionId);
    return v ? deepClone(v) : null;
  }
  async list(filter) {
    let result = Array.from(this.questions.values());
    if (filter) {
      if (filter.subjectId) result = result.filter((q) => q.subjectId === filter.subjectId);
      if (filter.grade !== void 0) result = result.filter((q) => q.grade === filter.grade);
      if (filter.type) result = result.filter((q) => q.type === filter.type);
      if (filter.cognitiveLevel) result = result.filter((q) => q.cognitiveLevel === filter.cognitiveLevel);
      if (filter.authorCodeId) result = result.filter((q) => q.authorCodeId === filter.authorCodeId);
      if (filter.questionBankId) result = result.filter((q) => q.questionBankId === filter.questionBankId);
      if (filter.status) result = result.filter((q) => q.status === filter.status);
      if (filter.offset) result = result.slice(filter.offset);
      if (filter.limit) result = result.slice(0, filter.limit);
    }
    return result.map(deepClone);
  }
  async create(question, initialVersion) {
    this.questions.set(question.id, deepClone(question));
    if (!this.versions.has(question.id)) {
      this.versions.set(question.id, /* @__PURE__ */ new Map());
    }
    this.versions.get(question.id).set(initialVersion.id, deepClone(initialVersion));
  }
  async addVersion(questionId, version) {
    if (!this.versions.has(questionId)) {
      this.versions.set(questionId, /* @__PURE__ */ new Map());
    }
    this.versions.get(questionId).set(version.id, deepClone(version));
    const q = this.questions.get(questionId);
    if (q) {
      q.currentVersionId = version.id;
      q.currentVersionNumber = version.versionNumber;
      q.updatedAt = version.createdAt;
    }
  }
  async archive(id) {
    const q = this.questions.get(id);
    if (q) {
      q.status = "archived";
      q.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    }
  }
  clear() {
    this.questions.clear();
    this.versions.clear();
  }
};
var MemoryQuestionBankRepository = class {
  constructor() {
    this.banks = /* @__PURE__ */ new Map();
  }
  async getById(id) {
    const b = this.banks.get(id);
    return b ? deepClone(b) : null;
  }
  async listByOwner(ownerCodeId) {
    return Array.from(this.banks.values()).filter((b) => b.ownerCodeId === ownerCodeId).map(deepClone);
  }
  async create(bank) {
    this.banks.set(bank.id, deepClone(bank));
  }
  async update(id, updates) {
    const b = this.banks.get(id);
    if (!b) return;
    this.banks.set(id, { ...b, ...deepClone(updates), updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
  }
  async delete(id) {
    this.banks.delete(id);
  }
  clear() {
    this.banks.clear();
  }
};
var MemoryExamBlueprintRepository = class {
  constructor() {
    this.blueprints = /* @__PURE__ */ new Map();
  }
  async getById(id) {
    const bp = this.blueprints.get(id);
    return bp ? deepClone(bp) : null;
  }
  async list(filter) {
    let result = Array.from(this.blueprints.values());
    if (filter) {
      if (filter.subjectId) result = result.filter((b) => b.subjectId === filter.subjectId);
      if (filter.grade !== void 0) result = result.filter((b) => b.grade === filter.grade);
      if (filter.creatorCodeId) result = result.filter((b) => b.creatorCodeId === filter.creatorCodeId);
      if (filter.status) result = result.filter((b) => b.status === filter.status);
      if (filter.offset) result = result.slice(filter.offset);
      if (filter.limit) result = result.slice(0, filter.limit);
    }
    return result.map(deepClone);
  }
  async create(blueprint) {
    this.blueprints.set(blueprint.id, deepClone(blueprint));
  }
  async update(id, updates) {
    const bp = this.blueprints.get(id);
    if (!bp) return;
    this.blueprints.set(id, { ...bp, ...deepClone(updates), updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
  }
  clear() {
    this.blueprints.clear();
  }
};
var MemoryExamRepository = class {
  constructor() {
    this.exams = /* @__PURE__ */ new Map();
  }
  async getById(id) {
    const exam = this.exams.get(id);
    return exam ? deepClone(exam) : null;
  }
  async list(filter) {
    let result = Array.from(this.exams.values());
    if (filter) {
      if (filter.subjectId) result = result.filter((e) => e.subjectId === filter.subjectId);
      if (filter.grade !== void 0) result = result.filter((e) => e.grade === filter.grade);
      if (filter.examType) result = result.filter((e) => e.examType === filter.examType);
      if (filter.visibility) result = result.filter((e) => e.visibility === filter.visibility);
      if (filter.moderationStatus) result = result.filter((e) => e.moderationStatus === filter.moderationStatus);
      if (filter.creatorCodeId) result = result.filter((e) => e.creatorCodeId === filter.creatorCodeId);
      if (filter.status) result = result.filter((e) => e.status === filter.status);
      if (filter.classroomId) result = result.filter((e) => e.targetClassroomIds?.includes(filter.classroomId));
      if (filter.offset) result = result.slice(filter.offset);
      if (filter.limit) result = result.slice(0, filter.limit);
    }
    return result.map(deepClone);
  }
  async create(exam) {
    this.exams.set(exam.id, deepClone(exam));
  }
  async update(id, updates) {
    const exam = this.exams.get(id);
    if (!exam) return;
    this.exams.set(id, { ...exam, ...deepClone(updates), updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
  }
  async publish(id) {
    const exam = this.exams.get(id);
    if (exam) {
      exam.moderationStatus = "approved";
      exam.status = "active";
      exam.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    }
  }
  async archive(id) {
    const exam = this.exams.get(id);
    if (exam) {
      exam.status = "archived";
      exam.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    }
  }
  clear() {
    this.exams.clear();
  }
};
var MemoryExamSessionRepository = class {
  constructor() {
    this.sessions = /* @__PURE__ */ new Map();
  }
  async getById(sessionId) {
    const s = this.sessions.get(sessionId);
    return s ? deepClone(s) : null;
  }
  async createSession(session) {
    this.sessions.set(session.id, deepClone(session));
  }
  async updateSession(session) {
    this.sessions.set(session.id, deepClone(session));
  }
  async updateSecurityContext(sessionId, context) {
    const s = this.sessions.get(sessionId);
    if (!s) return;
    s.securityContext = { ...s.securityContext, ...deepClone(context) };
  }
  async start(sessionId) {
    const s = this.sessions.get(sessionId);
    if (!s) return;
    s.status = "in_progress";
    s.startedAt = (/* @__PURE__ */ new Date()).toISOString();
    s.updatedAt = s.startedAt;
  }
  async finish(sessionId) {
    const s = this.sessions.get(sessionId);
    if (!s) return;
    s.status = "submitted";
    s.submittedAt = (/* @__PURE__ */ new Date()).toISOString();
    s.updatedAt = s.submittedAt;
  }
  clear() {
    this.sessions.clear();
  }
};
var MemorySubmissionRepository = class {
  constructor() {
    this.submissions = /* @__PURE__ */ new Map();
    this.gradingRecords = /* @__PURE__ */ new Map();
  }
  async getById(submissionId) {
    const sub = this.submissions.get(submissionId);
    return sub ? deepClone(sub) : null;
  }
  async getBySessionId(sessionId) {
    for (const sub of this.submissions.values()) {
      if (sub.sessionId === sessionId) return deepClone(sub);
    }
    return null;
  }
  async createSubmission(submission) {
    this.submissions.set(submission.id, deepClone(submission));
  }
  async getGradingRecord(submissionId) {
    const rec = this.gradingRecords.get(submissionId);
    return rec ? deepClone(rec) : null;
  }
  async saveGradingRecord(record) {
    this.gradingRecords.set(record.submissionId, deepClone(record));
  }
  clear() {
    this.submissions.clear();
    this.gradingRecords.clear();
  }
};
var MemoryResultRepository = class {
  constructor() {
    this.results = /* @__PURE__ */ new Map();
  }
  async getById(resultId) {
    const r = this.results.get(resultId);
    return r ? deepClone(r) : null;
  }
  async getBySessionId(sessionId) {
    for (const r of this.results.values()) {
      if (r.sessionId === sessionId) return deepClone(r);
    }
    return null;
  }
  async listByStudent(studentCodeId, filter) {
    let list = Array.from(this.results.values()).filter((r) => r.studentCodeId === studentCodeId);
    if (filter) {
      if (filter.examId) list = list.filter((r) => r.examId === filter.examId);
      if (filter.classroomId) list = list.filter((r) => r.classroomId === filter.classroomId);
      if (filter.offset) list = list.slice(filter.offset);
      if (filter.limit) list = list.slice(0, filter.limit);
    }
    return list.map(deepClone);
  }
  async listByExam(examId, filter) {
    let list = Array.from(this.results.values()).filter((r) => r.examId === examId);
    if (filter) {
      if (filter.studentCodeId) list = list.filter((r) => r.studentCodeId === filter.studentCodeId);
      if (filter.classroomId) list = list.filter((r) => r.classroomId === filter.classroomId);
      if (filter.offset) list = list.slice(filter.offset);
      if (filter.limit) list = list.slice(0, filter.limit);
    }
    return list.map(deepClone);
  }
  async createResult(result) {
    this.results.set(result.id, deepClone(result));
  }
  clear() {
    this.results.clear();
  }
};
var MemoryClassroomRepository = class {
  constructor() {
    this.classrooms = /* @__PURE__ */ new Map();
    this.members = /* @__PURE__ */ new Map();
  }
  // classroomId -> (studentCodeId -> Member)
  async getById(classroomId) {
    const c = this.classrooms.get(classroomId);
    return c ? deepClone(c) : null;
  }
  async listByTeacher(teacherCodeId) {
    return Array.from(this.classrooms.values()).filter((c) => c.teacherCodeId === teacherCodeId).map(deepClone);
  }
  async listByStudent(studentCodeId) {
    const matchedIds = [];
    for (const [cId, membersMap] of this.members.entries()) {
      if (membersMap.has(studentCodeId)) {
        matchedIds.push(cId);
      }
    }
    return matchedIds.map((id) => this.classrooms.get(id)).filter((c) => !!c).map(deepClone);
  }
  async create(classroom) {
    this.classrooms.set(classroom.id, deepClone(classroom));
    if (!this.members.has(classroom.id)) {
      this.members.set(classroom.id, /* @__PURE__ */ new Map());
    }
  }
  async update(classroomId, updates) {
    const c = this.classrooms.get(classroomId);
    if (!c) return;
    this.classrooms.set(classroomId, { ...c, ...deepClone(updates), updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
  }
  async getMembers(classroomId) {
    const m = this.members.get(classroomId);
    if (!m) return [];
    return Array.from(m.values()).map(deepClone);
  }
  async addMember(member) {
    if (!this.members.has(member.classroomId)) {
      this.members.set(member.classroomId, /* @__PURE__ */ new Map());
    }
    this.members.get(member.classroomId).set(member.studentCodeId, deepClone(member));
    const c = this.classrooms.get(member.classroomId);
    if (c) {
      c.memberCount = this.members.get(member.classroomId).size;
    }
  }
  async removeMember(classroomId, studentCodeId) {
    const m = this.members.get(classroomId);
    if (m) {
      m.delete(studentCodeId);
      const c = this.classrooms.get(classroomId);
      if (c) {
        c.memberCount = m.size;
      }
    }
  }
  clear() {
    this.classrooms.clear();
    this.members.clear();
  }
};
var MemoryAssignmentRepository = class {
  constructor(classroomRepo) {
    this.assignments = /* @__PURE__ */ new Map();
    this.classroomRepo = classroomRepo;
  }
  async getById(assignmentId) {
    const a = this.assignments.get(assignmentId);
    return a ? deepClone(a) : null;
  }
  async listByClassroom(classroomId) {
    return Array.from(this.assignments.values()).filter((a) => a.classroomId === classroomId).map(deepClone);
  }
  async listByStudent(studentCodeId) {
    if (!this.classroomRepo) {
      return Array.from(this.assignments.values()).map(deepClone);
    }
    const studentClasses = await this.classroomRepo.listByStudent(studentCodeId);
    const classIds = new Set(studentClasses.map((c) => c.id));
    return Array.from(this.assignments.values()).filter((a) => classIds.has(a.classroomId)).map(deepClone);
  }
  async create(assignment) {
    this.assignments.set(assignment.id, deepClone(assignment));
  }
  async update(assignmentId, updates) {
    const a = this.assignments.get(assignmentId);
    if (!a) return;
    this.assignments.set(assignmentId, { ...a, ...deepClone(updates), updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
  }
  clear() {
    this.assignments.clear();
  }
};
function createInMemoryRepositories() {
  const subjects = new MemorySubjectRepository();
  const questions = new MemoryQuestionRepository();
  const questionBanks = new MemoryQuestionBankRepository();
  const blueprints = new MemoryExamBlueprintRepository();
  const exams = new MemoryExamRepository();
  const sessions = new MemoryExamSessionRepository();
  const submissions = new MemorySubmissionRepository();
  const results = new MemoryResultRepository();
  const classrooms = new MemoryClassroomRepository();
  const assignments = new MemoryAssignmentRepository(classrooms);
  return {
    subjects,
    questions,
    questionBanks,
    blueprints,
    exams,
    sessions,
    submissions,
    results,
    classrooms,
    assignments,
    clearAll: () => {
      subjects.clear();
      questions.clear();
      questionBanks.clear();
      blueprints.clear();
      exams.clear();
      sessions.clear();
      submissions.clear();
      results.clear();
      classrooms.clear();
      assignments.clear();
    }
  };
}

// src/edu/core/repositories/firestoreRepository.ts
var FirestoreExamRepository = class {
  constructor(db) {
    this.db = db;
  }
  async getById(id) {
    const snap = await this.db.collection("exams").doc(id).get();
    if (!snap || !snap.exists) return null;
    return snap.data();
  }
  async list(filter) {
    let q = this.db.collection("exams");
    if (filter?.subjectId) q = q.where("subjectId", "==", filter.subjectId);
    if (filter?.grade !== void 0) q = q.where("grade", "==", filter.grade);
    if (filter?.status) q = q.where("status", "==", filter.status);
    if (filter?.visibility) q = q.where("visibility", "==", filter.visibility);
    if (filter?.limit) q = q.limit(filter.limit);
    const snap = await q.get();
    const results = [];
    snap.forEach((doc) => results.push(doc.data()));
    return results;
  }
  async create(exam) {
    throw new Error(`Exam ${exam.id} must be saved through the shared quizzes repository`);
  }
  async update(id, updates) {
    throw new Error(`Exam ${id} must be updated through the shared quizzes repository`);
  }
  async publish(id) {
    await this.update(id, {
      moderationStatus: "approved",
      status: "active"
    });
  }
  async archive(id) {
    await this.update(id, {
      status: "archived"
    });
  }
};
var FirestoreQuestionRepository = class {
  constructor(db) {
    this.db = db;
  }
  async getById(id) {
    const snap = await this.db.collection("questions").doc(id).get();
    if (!snap || !snap.exists) return null;
    return snap.data();
  }
  async getVersion(questionId, versionId) {
    const subSnap = await this.db.collection("questions").doc(questionId).collection("versions").doc(versionId).get();
    if (subSnap && subSnap.exists) {
      return subSnap.data();
    }
    const topSnap = await this.db.collection("question_versions").doc(versionId).get();
    if (topSnap && topSnap.exists) {
      return topSnap.data();
    }
    return null;
  }
  async list(filter) {
    let q = this.db.collection("questions");
    if (filter?.subjectId) q = q.where("subjectId", "==", filter.subjectId);
    if (filter?.grade !== void 0) q = q.where("grade", "==", filter.grade);
    if (filter?.type) q = q.where("type", "==", filter.type);
    if (filter?.limit) q = q.limit(filter.limit);
    const snap = await q.get();
    const results = [];
    snap.forEach((doc) => results.push(doc.data()));
    return results;
  }
  async create(question, initialVersion) {
    throw new Error(`Question ${question.id} must be saved with its parent exam in the shared quiz bank`);
  }
  async addVersion(questionId, version) {
    throw new Error(`Question ${questionId} versions must be saved with their parent exam in the shared quiz bank`);
  }
  async archive(id) {
    throw new Error(`Question ${id} must be archived through its parent exam in the shared quiz bank`);
  }
};
var FirestoreExamSessionRepository = class {
  constructor(db) {
    this.db = db;
  }
  async getById(sessionId) {
    const snap = await this.db.collection("exam_sessions").doc(sessionId).get();
    if (!snap || !snap.exists) return null;
    return snap.data();
  }
  async createSession(session) {
    await this.db.collection("exam_sessions").doc(session.id).set(session);
  }
  async updateSession(session) {
    await this.db.collection("exam_sessions").doc(session.id).set(session, { merge: true });
  }
  async updateSecurityContext(sessionId, context) {
    const snap = await this.db.collection("exam_sessions").doc(sessionId).get();
    if (!snap || !snap.exists) return;
    const current = snap.data();
    await this.db.collection("exam_sessions").doc(sessionId).update({
      securityContext: { ...current.securityContext, ...context },
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  async start(sessionId) {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    await this.db.collection("exam_sessions").doc(sessionId).update({
      status: "in_progress",
      startedAt: now,
      updatedAt: now
    });
  }
  async finish(sessionId) {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    await this.db.collection("exam_sessions").doc(sessionId).update({
      status: "submitted",
      submittedAt: now,
      updatedAt: now
    });
  }
};
var FirestoreSubmissionRepository = class {
  constructor(db) {
    this.db = db;
  }
  async getById(submissionId) {
    const snap = await this.db.collection("submissions").doc(submissionId).get();
    if (!snap || !snap.exists) return null;
    return snap.data();
  }
  async getBySessionId(sessionId) {
    const direct = await this.getById(sessionId);
    if (direct) return direct;
    const snap = await this.db.collection("submissions").where("sessionId", "==", sessionId).limit(1).get();
    if (!snap || snap.empty) return null;
    let found = null;
    snap.forEach((doc) => {
      found = doc.data();
    });
    return found;
  }
  async createSubmission(submission) {
    await this.db.collection("submissions").doc(submission.id).set(submission);
  }
  async getGradingRecord(submissionId) {
    const snap = await this.db.collection("grading_records").doc(submissionId).get();
    if (!snap || !snap.exists) return null;
    return snap.data();
  }
  async saveGradingRecord(record) {
    await this.db.collection("grading_records").doc(record.submissionId).set(record);
  }
};
var FirestoreResultRepository = class {
  constructor(db) {
    this.db = db;
  }
  async getById(resultId) {
    const snap = await this.db.collection("results").doc(resultId).get();
    if (!snap || !snap.exists) return null;
    return snap.data();
  }
  async getBySessionId(sessionId) {
    const directRes = await this.getById(`res_${sessionId}`);
    if (directRes) return directRes;
    const direct = await this.getById(sessionId);
    if (direct) return direct;
    const snap = await this.db.collection("results").where("sessionId", "==", sessionId).limit(1).get();
    if (!snap || snap.empty) return null;
    let found = null;
    snap.forEach((doc) => {
      found = doc.data();
    });
    return found;
  }
  async listByStudent(studentCodeId, filter) {
    let q = this.db.collection("results").where("studentCodeId", "==", studentCodeId);
    if (filter?.examId) q = q.where("examId", "==", filter.examId);
    if (filter?.limit) q = q.limit(filter.limit);
    const snap = await q.get();
    const results = [];
    snap.forEach((doc) => results.push(doc.data()));
    return results;
  }
  async listByExam(examId, filter) {
    let q = this.db.collection("results").where("examId", "==", examId);
    if (filter?.studentCodeId) q = q.where("studentCodeId", "==", filter.studentCodeId);
    if (filter?.limit) q = q.limit(filter.limit);
    const snap = await q.get();
    const results = [];
    snap.forEach((doc) => results.push(doc.data()));
    return results;
  }
  async createResult(result) {
    await this.db.collection("results").doc(result.id).set(result);
  }
};

// src/edu/core/repositories/v2QuizRepository.ts
var FirestoreV2QuizRepository = class {
  constructor(db) {
    this.db = db;
  }
  async getQuizById(quizId) {
    if (!this.db) return null;
    try {
      let ref = this.db.collection("quizzes").doc(quizId);
      let snap = await ref.get();
      if ((!snap || !snap.exists) && quizId !== quizId.toUpperCase()) {
        ref = this.db.collection("quizzes").doc(quizId.toUpperCase());
        snap = await ref.get();
      }
      if (!snap || !snap.exists) return null;
      const data = snap.data();
      if (data.eduspaceV3?.exam) {
        const exam = data.eduspaceV3.exam;
        const referencedVersions = /* @__PURE__ */ new Map();
        for (const section of exam.sections || []) {
          for (const reference of section.questions || []) {
            const versionIds = referencedVersions.get(reference.questionId) || /* @__PURE__ */ new Set();
            if (reference.questionVersionId) versionIds.add(reference.questionVersionId);
            referencedVersions.set(reference.questionId, versionIds);
          }
        }
        const questionBankSnapshot = await ref.collection("questionBank").get();
        const questionRecords = /* @__PURE__ */ new Map();
        questionBankSnapshot.forEach((questionSnapshot) => {
          questionRecords.set(questionSnapshot.id, questionSnapshot.data() || {});
        });
        const bundles = await Promise.all(Array.from(referencedVersions.entries(), async ([questionId, versionIds]) => {
          const questionRecord = questionRecords.get(questionId);
          if (!questionRecord) return [];
          const question = questionRecord.question || questionRecord;
          const resolvedVersionIds = Array.from(versionIds.size > 0 ? versionIds : /* @__PURE__ */ new Set([question.currentVersionId]));
          return Promise.all(resolvedVersionIds.map(async (versionId) => {
            if (questionRecord.activeVersion?.id === versionId) {
              return { question, version: questionRecord.activeVersion };
            }
            const versionSnapshot = await ref.collection("questionBank").doc(questionId).collection("versions").doc(versionId).get();
            return versionSnapshot?.exists ? { question, version: versionSnapshot.data() } : null;
          }));
        }));
        data.eduspaceV3.questions = bundles.flatMap((bundle) => bundle.filter(Boolean));
      }
      return data;
    } catch {
      return null;
    }
  }
  async listQuizzes(limit = 50) {
    if (!this.db) return [];
    try {
      let q = this.db.collection("quizzes");
      if (limit > 0) {
        q = q.limit(limit);
      }
      const snap = await q.get();
      const results = [];
      snap.forEach((doc) => {
        results.push({
          id: doc.id,
          data: doc.data()
        });
      });
      return results;
    } catch {
      return [];
    }
  }
  /**
   * Stores a V3 exam and its current question versions in the shared quizzes
   * record. New exam definitions no longer create separate exams/questions/
   * question_versions documents.
   */
  async saveV3Bundle(exam, questions) {
    if (!this.db) throw new Error("Firestore is not available");
    if (questions.length > 249) {
      throw new Error("\u0110\u1EC1 v\u01B0\u1EE3t qu\xE1 gi\u1EDBi h\u1EA1n 249 c\xE2u h\u1ECFi cho m\u1ED9t l\u1EA7n l\u01B0u an to\xE0n.");
    }
    const ref = this.db.collection("quizzes").doc(exam.id);
    const existing = await ref.get();
    const existingData = existing?.exists ? existing.data() : null;
    if (existingData && !existingData.eduspaceV3) {
      throw new Error("M\xE3 \u0111\u1EC1 n\xE0y \u0111ang thu\u1ED9c \u0111\u1EC1 V2. H\xE3y m\u1EDF v\xE0 ch\u1EC9nh s\u1EEDa \u0111\u1EC1 b\u1EB1ng Edu Admin.");
    }
    if (exam.id !== exam.id.toUpperCase()) {
      const caseVariant = await this.db.collection("quizzes").doc(exam.id.toUpperCase()).get();
      if (caseVariant?.exists && caseVariant.id !== exam.id) {
        throw new Error(`M\xE3 \u0111\u1EC1 \u0111\xE3 t\u1ED3n t\u1EA1i d\u01B0\u1EDBi d\u1EA1ng ${caseVariant.id}; h\xE3y d\xF9ng \u0111\xFAng c\xE1ch vi\u1EBFt hoa/th\u01B0\u1EDDng c\u1EE7a m\xE3.`);
      }
    }
    const batch = this.db.batch?.();
    const preparedVersions = await Promise.all(questions.map(async (bundle) => {
      const questionRef = ref.collection("questionBank").doc(bundle.question.id);
      const savedQuestion = await questionRef.get();
      const previous = savedQuestion?.exists ? savedQuestion.data() : null;
      const previousQuestion = previous?.question || previous;
      const versionNumber = Number(previousQuestion?.currentVersionNumber || 0) + 1;
      const versionId = `${bundle.question.id}_v${versionNumber}`;
      const question = {
        ...bundle.question,
        currentVersionId: versionId,
        currentVersionNumber: versionNumber,
        updatedAt: exam.updatedAt
      };
      const version = {
        ...bundle.version,
        id: versionId,
        questionId: bundle.question.id,
        versionNumber
      };
      if (batch) {
        batch.set(questionRef, {
          question,
          activeVersion: version,
          currentVersionId: versionId,
          currentVersionNumber: versionNumber
        });
        batch.set(questionRef.collection("versions").doc(versionId), version);
      } else {
        await questionRef.set({
          question,
          activeVersion: version,
          currentVersionId: versionId,
          currentVersionNumber: versionNumber
        });
        await questionRef.collection("versions").doc(versionId).set(version);
      }
      return { questionId: bundle.question.id, versionId };
    }));
    const questionVersionIds = new Map(preparedVersions.map(({ questionId, versionId }) => [questionId, versionId]));
    const examWithPinnedVersions = {
      ...exam,
      sections: exam.sections.map((section) => ({
        ...section,
        questions: section.questions.map((reference) => ({
          ...reference,
          questionVersionId: questionVersionIds.get(reference.questionId) || reference.questionVersionId
        }))
      }))
    };
    const quizRecord = {
      id: exam.id,
      schemaVersion: 1,
      format: "eduspace-v3",
      title: exam.title,
      description: exam.description || "",
      subject: exam.subjectId,
      grade: exam.grade,
      duration: exam.durationMinutes,
      visibility: exam.visibility,
      targetClassrooms: exam.targetClassroomIds || [],
      creatorUid: exam.creatorCodeId,
      status: exam.status,
      createdAt: exam.createdAt,
      updatedAt: exam.updatedAt,
      eduspaceV3: {
        schemaVersion: 1,
        exam: examWithPinnedVersions
      }
    };
    if (batch) {
      batch.set(ref, quizRecord);
      await batch.commit();
    } else {
      await ref.set(quizRecord);
    }
  }
};

// src/edu/core/repositories/v2CompatibleRepository.ts
var V2QuizBundleCache = class {
  constructor() {
    this.cache = /* @__PURE__ */ new Map();
  }
  get(examId) {
    return this.cache.get(examId);
  }
  set(examId, bundle) {
    const qMap = /* @__PURE__ */ new Map();
    for (const q of bundle.questions) {
      qMap.set(q.id, q);
    }
    const vMap = /* @__PURE__ */ new Map();
    for (const v of bundle.versions) {
      vMap.set(v.id, v);
    }
    const entry = {
      exam: bundle.exam,
      questions: qMap,
      versions: vMap
    };
    this.cache.set(examId, entry);
    return entry;
  }
  findQuestion(questionId) {
    for (const bundle of this.cache.values()) {
      const q = bundle.questions.get(questionId);
      if (q) return q;
    }
    return void 0;
  }
  findVersion(versionId) {
    for (const bundle of this.cache.values()) {
      const v = bundle.versions.get(versionId);
      if (v) return v;
    }
    return void 0;
  }
  clear() {
    this.cache.clear();
  }
};
var V2CompatibleExamRepository = class {
  constructor(primaryRepo, v2Reader, cache = new V2QuizBundleCache()) {
    this.primaryRepo = primaryRepo;
    this.v2Reader = v2Reader;
    this.cache = cache;
  }
  getCache() {
    return this.cache;
  }
  async getById(id) {
    const cached = this.cache.get(id);
    if (cached) return cached.exam;
    const raw = await this.v2Reader.getQuizById(id);
    if (raw) {
      const bundle = adaptLegacyV2QuizBundle(id, raw);
      this.cache.set(id, bundle);
      return bundle.exam;
    }
    return this.primaryRepo.getById(id);
  }
  async list(filter) {
    const legacyList = await this.v2Reader.listQuizzes(filter?.limit || 50);
    const adaptedExams = [];
    for (const item of legacyList) {
      const bundle = adaptLegacyV2QuizBundle(item.id, item.data);
      if (!item.data.eduspaceV3) this.cache.set(item.id, bundle);
      adaptedExams.push(bundle.exam);
    }
    if (adaptedExams.length > 0) return adaptedExams;
    return this.primaryRepo.list(filter);
  }
  async create(exam) {
    if (!this.v2Reader.saveV3Bundle) throw new Error("Shared quiz storage is unavailable");
    await this.v2Reader.saveV3Bundle(exam, []);
  }
  async update(id, updates) {
    const raw = await this.v2Reader.getQuizById(id);
    if (!raw?.eduspaceV3?.exam) {
      throw new Error("V2 quiz records must be edited in the V2 authoring tool");
    }
    if (!this.v2Reader.saveV3Bundle) throw new Error("Shared quiz storage is unavailable");
    const bundle = adaptLegacyV2QuizBundle(id, raw);
    const currentQuestions = raw.eduspaceV3.questions || [];
    await this.v2Reader.saveV3Bundle({ ...bundle.exam, ...updates, id }, currentQuestions);
  }
  async publish(id) {
    return this.update(id, { moderationStatus: "approved", status: "active" });
  }
  async archive(id) {
    return this.update(id, { status: "archived" });
  }
};
var V2CompatibleQuestionRepository = class {
  constructor(primaryRepo, v2Reader, cache) {
    this.primaryRepo = primaryRepo;
    this.v2Reader = v2Reader;
    this.cache = cache;
  }
  extractQuizId(id) {
    const match = id.match(/^(.+)_q_\d+/);
    return match ? match[1] : null;
  }
  async getById(id) {
    const cached = this.cache.findQuestion(id);
    if (cached) return cached;
    const quizId = this.extractQuizId(id);
    if (quizId) {
      const raw = await this.v2Reader.getQuizById(quizId);
      if (raw) {
        const bundle = adaptLegacyV2QuizBundle(quizId, raw);
        this.cache.set(quizId, bundle);
        return this.cache.findQuestion(id) || null;
      }
    }
    return this.primaryRepo.getById(id);
  }
  async getVersion(questionId, versionId) {
    const cached = this.cache.findVersion(versionId);
    if (cached) return cached;
    const quizId = this.extractQuizId(questionId) || this.extractQuizId(versionId);
    if (quizId) {
      const raw = await this.v2Reader.getQuizById(quizId);
      if (raw) {
        const bundle = adaptLegacyV2QuizBundle(quizId, raw);
        this.cache.set(quizId, bundle);
        return this.cache.findVersion(versionId) || null;
      }
    }
    return this.primaryRepo.getVersion(questionId, versionId);
  }
  async list(filter) {
    return this.primaryRepo.list(filter);
  }
  async create(question, initialVersion) {
    throw new Error(`Question ${question.id} must be saved with its parent exam in the shared quiz bank`);
  }
  async addVersion(questionId, version) {
    throw new Error(`Question ${questionId} versions must be saved with their parent exam in the shared quiz bank`);
  }
  async archive(id) {
    throw new Error(`Question ${id} must be archived through its parent exam in the shared quiz bank`);
  }
};

// src/edu/core/api/client.ts
var EduSpaceApiClient = class {
  constructor(config = {}) {
    this.baseUrl = config.baseUrl || "";
    this.getToken = config.getToken;
    this.fetchFn = config.fetchFn || (typeof fetch !== "undefined" ? fetch.bind(globalThis) : void 0);
  }
  async request(endpoint, options = {}) {
    if (!this.fetchFn) {
      throw EduSpaceError.internalError("Fetch function is not available in current environment");
    }
    const headers = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...options.headers || {}
    };
    if (this.getToken) {
      try {
        const token = await this.getToken();
        if (token) {
          headers["Authorization"] = `Bearer ${token}`;
        }
      } catch (err) {
        throw EduSpaceError.unauthenticated("Failed to retrieve authentication token");
      }
    }
    const url = `${this.baseUrl}${endpoint}`;
    let response;
    try {
      response = await this.fetchFn(url, {
        ...options,
        headers
      });
    } catch (networkError) {
      throw EduSpaceError.internalError(`Network request failed: ${networkError?.message || "Unknown network error"}`);
    }
    let body;
    const text = await response.text();
    try {
      body = text ? JSON.parse(text) : {};
    } catch {
      throw EduSpaceError.internalError(`Invalid JSON response from server (${response.status})`);
    }
    if (!response.ok || body.success === false) {
      const errPayload = body.error || {};
      const code = errPayload.code || this.mapHttpStatusToErrorCode(response.status);
      const message = errPayload.message || `API request failed with status ${response.status}`;
      throw new EduSpaceError({
        code,
        message,
        status: response.status,
        details: errPayload.details,
        retryAllowed: errPayload.retryAllowed ?? false
      });
    }
    return body;
  }
  mapHttpStatusToErrorCode(status) {
    switch (status) {
      case 400:
        return "VALIDATION_ERROR";
      case 401:
        return "UNAUTHENTICATED";
      case 403:
        return "FORBIDDEN";
      case 404:
        return "NOT_FOUND";
      case 409:
        return "CONFLICT";
      case 410:
        return "SESSION_EXPIRED";
      case 423:
        return "SUBMISSION_CLOSED";
      case 429:
        return "RATE_LIMITED";
      case 503:
        return "GRADING_UNAVAILABLE";
      default:
        return "INTERNAL_ERROR";
    }
  }
  // ----------------------------------------------------------------------
  // 1. Question Banks API (/api/v3/question-banks)
  // ----------------------------------------------------------------------
  async getQuestionBanks(params) {
    const searchParams = new URLSearchParams();
    if (params?.subjectId) searchParams.set("subjectId", params.subjectId);
    if (params?.grade) searchParams.set("grade", String(params.grade));
    if (params?.scope) searchParams.set("scope", params.scope);
    const query = searchParams.toString();
    return this.request(`/api/v3/question-banks${query ? `?${query}` : ""}`);
  }
  async createQuestionBank(data) {
    return this.request("/api/v3/question-banks", {
      method: "POST",
      body: JSON.stringify(data)
    });
  }
  // ----------------------------------------------------------------------
  // 2. Questions API (/api/v3/questions)
  // ----------------------------------------------------------------------
  async getQuestions(params) {
    const searchParams = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== void 0 && v !== null) searchParams.set(k, String(v));
      });
    }
    const query = searchParams.toString();
    return this.request(`/api/v3/questions${query ? `?${query}` : ""}`);
  }
  async getQuestion(id) {
    return this.request(`/api/v3/questions/${encodeURIComponent(id)}`);
  }
  async createQuestion(data) {
    return this.request("/api/v3/questions", {
      method: "POST",
      body: JSON.stringify(data)
    });
  }
  async createQuestionVersion(questionId, data) {
    return this.request(`/api/v3/questions/${encodeURIComponent(questionId)}/versions`, {
      method: "POST",
      body: JSON.stringify(data)
    });
  }
  // ----------------------------------------------------------------------
  // 3. Exam Blueprints API (/api/v3/exam-blueprints)
  // ----------------------------------------------------------------------
  async createExamBlueprint(data) {
    return this.request("/api/v3/exam-blueprints", {
      method: "POST",
      body: JSON.stringify(data)
    });
  }
  async getExamBlueprint(id) {
    return this.request(`/api/v3/exam-blueprints/${encodeURIComponent(id)}`);
  }
  // ----------------------------------------------------------------------
  // 4. Exams API (/api/v3/exams)
  // ----------------------------------------------------------------------
  async getExams(params) {
    const searchParams = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== void 0 && v !== null) searchParams.set(k, String(v));
      });
    }
    const query = searchParams.toString();
    return this.request(`/api/v3/exams${query ? `?${query}` : ""}`);
  }
  async getExam(id) {
    return this.request(`/api/v3/exams/${encodeURIComponent(id)}`);
  }
  async publishExam(id) {
    return this.request(`/api/v3/exams/${encodeURIComponent(id)}/publish`, {
      method: "POST"
    });
  }
  // ----------------------------------------------------------------------
  // 5. Exam Sessions API (/api/v3/exam-sessions)
  // ----------------------------------------------------------------------
  async startExamSession(dto) {
    return this.request("/api/v3/exam-sessions", {
      method: "POST",
      body: JSON.stringify(dto)
    });
  }
  async resumeExamSession(sessionId) {
    return this.request(`/api/v3/exam-sessions/${encodeURIComponent(sessionId)}/resume`);
  }
  async autosaveExamSession(sessionId, answersPayload) {
    return this.request(`/api/v3/exam-sessions/${encodeURIComponent(sessionId)}/autosave`, {
      method: "POST",
      body: JSON.stringify({ answersPayload })
    });
  }
  async submitExamSession(sessionId, answers) {
    return this.request(`/api/v3/exam-sessions/${encodeURIComponent(sessionId)}/submit`, {
      method: "POST",
      body: JSON.stringify({ answers })
    });
  }
  // ----------------------------------------------------------------------
  // 6. Grading & Results API (/api/v3/grading & /api/v3/results)
  // ----------------------------------------------------------------------
  async submitManualGrading(dto) {
    return this.request("/api/v3/grading/manual", {
      method: "POST",
      body: JSON.stringify(dto)
    });
  }
  async requestAiGradingAssist(dto) {
    return this.request("/api/v3/grading/ai-assist", {
      method: "POST",
      body: JSON.stringify(dto)
    });
  }
  async getResult(id) {
    return this.request(`/api/v3/results/${encodeURIComponent(id)}`);
  }
  // ----------------------------------------------------------------------
  // 7. Classrooms & Assignments API (/api/v3/classrooms & /api/v3/assignments)
  // ----------------------------------------------------------------------
  async createClassroom(dto) {
    return this.request("/api/v3/classrooms", {
      method: "POST",
      body: JSON.stringify(dto)
    });
  }
  async joinClassroom(joinCode) {
    return this.request("/api/v3/classrooms/join", {
      method: "POST",
      body: JSON.stringify({ joinCode })
    });
  }
  async createAssignment(dto) {
    return this.request("/api/v3/assignments", {
      method: "POST",
      body: JSON.stringify(dto)
    });
  }
  // ----------------------------------------------------------------------
  // 8. Moderation API (/api/v3/moderation)
  // ----------------------------------------------------------------------
  async getModerationQueue() {
    return this.request("/api/v3/moderation/queue");
  }
  async decideModeration(dto) {
    return this.request("/api/v3/moderation/decide", {
      method: "POST",
      body: JSON.stringify(dto)
    });
  }
};

// src/edu/engine/random/prng.ts
function hashSeed(seed) {
  if (typeof seed === "number") {
    return seed | 0 || 1;
  }
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}
function createDeterministicRng(seed) {
  let a = hashSeed(seed);
  return function next() {
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function deterministicShuffle(array, rng) {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }
  return result;
}

// src/edu/engine/registry/questionRegistry.ts
var singleChoicePlugin = {
  type: "single_choice",
  defaultGradingMethod: "automatic",
  supportsAutomaticGrading: true,
  validateDefinition(content, gradingConfig) {
    if (!content || !Array.isArray(content.options) || content.options.length < 2) {
      throw EduSpaceError.validationError("Single Choice question must have at least 2 options");
    }
    const optionIds = new Set(content.options.map((o) => o.id));
    if (optionIds.size !== content.options.length) {
      throw EduSpaceError.validationError("Single Choice options must have unique IDs");
    }
    const correctId = gradingConfig?.payload?.correctOptionId;
    if (!correctId || !optionIds.has(correctId)) {
      throw EduSpaceError.validationError(`Single Choice correctOptionId '${correctId}' does not exist in options`);
    }
  },
  validateResponse(response) {
    if (response === void 0 || response === null) {
      throw EduSpaceError.validationError("Student response cannot be empty");
    }
    const selected = typeof response === "object" ? response.selectedOptionId : response;
    if (typeof selected !== "string") {
      throw EduSpaceError.validationError("Single Choice response must specify selectedOptionId as string");
    }
  },
  evaluate(response, content, gradingConfig, allocatedPoints) {
    if (response === void 0 || response === null) {
      return {
        maxPoints: allocatedPoints,
        awardedPoints: 0,
        isCorrect: false,
        explanation: gradingConfig?.explanation,
        gradingMethod: "automatic"
      };
    }
    const selected = typeof response === "object" ? response.selectedOptionId : response;
    const correct = gradingConfig?.payload?.correctOptionId || gradingConfig?.correctOptionId;
    const isCorrect = selected === correct;
    return {
      maxPoints: allocatedPoints,
      awardedPoints: isCorrect ? allocatedPoints : 0,
      isCorrect,
      explanation: gradingConfig?.explanation,
      gradingMethod: "automatic"
    };
  }
};
var multipleChoicePlugin = {
  type: "multiple_choice",
  defaultGradingMethod: "automatic",
  supportsAutomaticGrading: true,
  validateDefinition(content, gradingConfig) {
    if (!content || !Array.isArray(content.options) || content.options.length < 2) {
      throw EduSpaceError.validationError("Multiple Choice question must have at least 2 options");
    }
    const optionIds = new Set(content.options.map((o) => o.id));
    const correctIds = gradingConfig?.payload?.correctOptionIds;
    if (!Array.isArray(correctIds) || correctIds.length === 0) {
      throw EduSpaceError.validationError("Multiple Choice must define at least one correctOptionId");
    }
    for (const cid of correctIds) {
      if (!optionIds.has(cid)) {
        throw EduSpaceError.validationError(`Multiple Choice correctOptionId '${cid}' does not exist in options`);
      }
    }
  },
  validateResponse(response) {
    const selected = Array.isArray(response) ? response : Array.isArray(response?.selectedOptionIds) ? response.selectedOptionIds : null;
    if (!selected) {
      throw EduSpaceError.validationError("Multiple Choice response must provide selectedOptionIds array");
    }
  },
  evaluate(response, content, gradingConfig, allocatedPoints) {
    const selected = Array.isArray(response) ? response : Array.isArray(response?.selectedOptionIds) ? response.selectedOptionIds : [];
    const correct = gradingConfig?.payload?.correctOptionIds || gradingConfig?.correctOptionIds || [];
    const partial = !!(gradingConfig?.payload?.partialScoring ?? gradingConfig?.partialScoring);
    const selectedSet = new Set(selected);
    const correctSet = new Set(correct);
    let isExact = selected.length === correct.length && correct.every((c) => selectedSet.has(c));
    if (!partial) {
      return {
        maxPoints: allocatedPoints,
        awardedPoints: isExact ? allocatedPoints : 0,
        isCorrect: isExact,
        explanation: gradingConfig?.explanation,
        gradingMethod: "automatic"
      };
    }
    let correctCount = 0;
    let incorrectCount = 0;
    for (const s of selected) {
      if (correctSet.has(s)) correctCount++;
      else incorrectCount++;
    }
    const netScore = Math.max(0, (correctCount - incorrectCount) / correct.length);
    const awardedPoints = Number((netScore * allocatedPoints).toFixed(3));
    return {
      maxPoints: allocatedPoints,
      awardedPoints,
      isCorrect: isExact,
      partialBreakdown: { correctCount, incorrectCount },
      explanation: gradingConfig?.explanation,
      gradingMethod: "automatic"
    };
  }
};
var trueFalsePlugin = {
  type: "true_false",
  defaultGradingMethod: "automatic",
  supportsAutomaticGrading: true,
  validateDefinition(content, gradingConfig) {
    if (!content || !Array.isArray(content.items) || content.items.length === 0) {
      throw EduSpaceError.validationError("True/False question must define items array");
    }
    const correctMap = gradingConfig?.payload?.correctAnswers || gradingConfig?.correctAnswers;
    if (!correctMap || typeof correctMap !== "object") {
      throw EduSpaceError.validationError("True/False question must define correctAnswers map");
    }
    for (const item of content.items) {
      if (typeof correctMap[item.id] !== "boolean") {
        throw EduSpaceError.validationError(`True/False item '${item.id}' missing boolean correct answer`);
      }
    }
  },
  validateResponse(response) {
    const map = response?.answers || response?.tfAnswers || response;
    if (!map || typeof map !== "object") {
      throw EduSpaceError.validationError("True/False response must provide answers map");
    }
  },
  evaluate(response, content, gradingConfig, allocatedPoints) {
    const studentMap = (response && typeof response === "object" ? response.answers || response.tfAnswers || response : {}) || {};
    const correctMap = gradingConfig?.payload?.correctAnswers || gradingConfig?.correctAnswers || {};
    const items = content?.items || [];
    const ladder = gradingConfig?.payload?.partialScoreLadder || gradingConfig?.partialScoreLadder || [0.1, 0.25, 0.5, 1];
    const breakdown = {};
    let correctCount = 0;
    for (const item of items) {
      const isCorrect = studentMap[item.id] === correctMap[item.id];
      if (isCorrect) correctCount++;
      breakdown[item.id] = isCorrect ? 1 : 0;
    }
    let awardedPoints = 0;
    if (correctCount > 0) {
      const ladderIndex = Math.min(correctCount - 1, ladder.length - 1);
      const ladderMultiplier = ladder[ladderIndex] ?? 0;
      awardedPoints = Number((ladderMultiplier * (allocatedPoints / 1)).toFixed(3));
    }
    const isAllCorrect = correctCount === items.length;
    return {
      maxPoints: allocatedPoints,
      awardedPoints,
      isCorrect: isAllCorrect,
      partialBreakdown: breakdown,
      explanation: gradingConfig?.explanation,
      gradingMethod: "automatic"
    };
  }
};
var shortAnswerPlugin = {
  type: "short_answer",
  defaultGradingMethod: "automatic",
  supportsAutomaticGrading: true,
  validateDefinition(content, gradingConfig) {
    const acceptable = gradingConfig?.payload?.acceptableAnswers;
    if (!Array.isArray(acceptable) || acceptable.length === 0) {
      throw EduSpaceError.validationError("Short Answer must define at least one acceptable answer");
    }
  },
  validateResponse(response) {
    const text = typeof response === "object" ? response.text : response;
    if (typeof text !== "string") {
      throw EduSpaceError.validationError("Short Answer response must be a string");
    }
  },
  evaluate(response, content, gradingConfig, allocatedPoints) {
    if (response === void 0 || response === null) {
      return {
        maxPoints: allocatedPoints,
        awardedPoints: 0,
        isCorrect: false,
        explanation: gradingConfig?.explanation,
        gradingMethod: "automatic"
      };
    }
    let studentText = typeof response === "object" ? String(response.text ?? "") : String(response ?? "");
    const acceptable = gradingConfig?.payload?.acceptableAnswers || gradingConfig?.acceptableAnswers || [];
    const caseSensitive = !!(gradingConfig?.payload?.caseSensitive ?? gradingConfig?.caseSensitive);
    const trimWhitespace = (gradingConfig?.payload?.trimWhitespace ?? gradingConfig?.trimWhitespace) !== false;
    if (trimWhitespace) studentText = studentText.trim();
    if (!caseSensitive) studentText = studentText.toLowerCase();
    const isMatch = acceptable.some((ans) => {
      let target = String(ans);
      if (trimWhitespace) target = target.trim();
      if (!caseSensitive) target = target.toLowerCase();
      return target === studentText;
    });
    return {
      maxPoints: allocatedPoints,
      awardedPoints: isMatch ? allocatedPoints : 0,
      isCorrect: isMatch,
      explanation: gradingConfig?.explanation,
      gradingMethod: "automatic"
    };
  }
};
var numericPlugin = {
  type: "numeric",
  defaultGradingMethod: "automatic",
  supportsAutomaticGrading: true,
  validateDefinition(content, gradingConfig) {
    const exact = gradingConfig?.payload?.exactValue ?? gradingConfig?.exactValue;
    if (typeof exact !== "number" || isNaN(exact)) {
      throw EduSpaceError.validationError("Numeric question must define a numeric exactValue");
    }
  },
  validateResponse(response) {
    const val = typeof response === "object" ? response.value : response;
    if (val === void 0 || val === null || val === "") {
      throw EduSpaceError.validationError("Numeric response cannot be empty");
    }
    const num = typeof val === "number" ? val : parseFloat(String(val).replace(",", "."));
    if (isNaN(num)) {
      throw EduSpaceError.validationError("Numeric response must be a valid number");
    }
  },
  evaluate(response, content, gradingConfig, allocatedPoints) {
    if (response === void 0 || response === null) {
      return {
        maxPoints: allocatedPoints,
        awardedPoints: 0,
        isCorrect: false,
        explanation: gradingConfig?.explanation,
        gradingMethod: "automatic"
      };
    }
    const rawVal = typeof response === "object" ? response.value : response;
    const submittedNum = typeof rawVal === "number" ? rawVal : parseFloat(String(rawVal || "").replace(",", "."));
    const exactValue = Number(gradingConfig?.payload?.exactValue ?? gradingConfig?.exactValue ?? 0);
    const tolerance = Number(gradingConfig?.payload?.tolerance ?? gradingConfig?.tolerance ?? 0);
    const isCorrect = !isNaN(submittedNum) && Math.abs(submittedNum - exactValue) <= tolerance;
    return {
      maxPoints: allocatedPoints,
      awardedPoints: isCorrect ? allocatedPoints : 0,
      isCorrect,
      explanation: gradingConfig?.explanation,
      gradingMethod: "automatic"
    };
  }
};
var essayPlugin = {
  type: "essay",
  defaultGradingMethod: "manual",
  supportsAutomaticGrading: false,
  validateDefinition(content, gradingConfig) {
  },
  validateResponse(response) {
    const text = typeof response === "object" ? response.text : response;
    if (typeof text !== "string") {
      throw EduSpaceError.validationError("Essay response must be a text string");
    }
  },
  evaluate(response, content, gradingConfig, allocatedPoints) {
    return {
      maxPoints: allocatedPoints,
      awardedPoints: 0,
      isCorrect: false,
      explanation: gradingConfig?.explanation,
      gradingMethod: "manual",
      needsManualReview: true
    };
  }
};
var matchingPlugin = {
  type: "matching",
  defaultGradingMethod: "automatic",
  supportsAutomaticGrading: true,
  validateDefinition(content, gradingConfig) {
    if (!content || !Array.isArray(content.leftItems) || !Array.isArray(content.rightItems)) {
      throw EduSpaceError.validationError("Matching question must define leftItems and rightItems");
    }
    const pairs = gradingConfig?.payload?.pairs;
    if (!pairs || typeof pairs !== "object") {
      throw EduSpaceError.validationError("Matching question must define pairs mapping");
    }
  },
  validateResponse(response) {
    const pairs = response?.pairs || response;
    if (!pairs || typeof pairs !== "object") {
      throw EduSpaceError.validationError("Matching response must provide pairs map");
    }
  },
  evaluate(response, content, gradingConfig, allocatedPoints) {
    if (response === void 0 || response === null) {
      return {
        maxPoints: allocatedPoints,
        awardedPoints: 0,
        isCorrect: false,
        explanation: gradingConfig?.explanation,
        gradingMethod: "automatic"
      };
    }
    const studentPairs = response?.pairs || response || {};
    const correctPairs = gradingConfig?.payload?.pairs || {};
    const leftItems = content?.leftItems || [];
    let correctMatches = 0;
    const breakdown = {};
    for (const left of leftItems) {
      const isMatch = studentPairs[left.id] === correctPairs[left.id];
      if (isMatch) correctMatches++;
      breakdown[left.id] = isMatch ? 1 : 0;
    }
    const totalCount = Math.max(1, leftItems.length);
    const scoreFraction = correctMatches / totalCount;
    const awardedPoints = Number((scoreFraction * allocatedPoints).toFixed(3));
    const isAllCorrect = correctMatches === totalCount;
    return {
      maxPoints: allocatedPoints,
      awardedPoints,
      isCorrect: isAllCorrect,
      partialBreakdown: breakdown,
      explanation: gradingConfig?.explanation,
      gradingMethod: "automatic"
    };
  }
};
var orderingPlugin = {
  type: "ordering",
  defaultGradingMethod: "automatic",
  supportsAutomaticGrading: true,
  validateDefinition(content, gradingConfig) {
    if (!content || !Array.isArray(content.items) || content.items.length < 2) {
      throw EduSpaceError.validationError("Ordering question must have at least 2 items");
    }
    const correctOrder = gradingConfig?.payload?.correctOrder;
    if (!Array.isArray(correctOrder) || correctOrder.length !== content.items.length) {
      throw EduSpaceError.validationError("Ordering question must define correctOrder matching items length");
    }
  },
  validateResponse(response) {
    const order = Array.isArray(response) ? response : response?.orderedIds;
    if (!Array.isArray(order)) {
      throw EduSpaceError.validationError("Ordering response must provide orderedIds array");
    }
  },
  evaluate(response, content, gradingConfig, allocatedPoints) {
    const studentOrder = Array.isArray(response) ? response : response?.orderedIds || [];
    const correctOrder = gradingConfig?.payload?.correctOrder || [];
    const isMatch = studentOrder.length === correctOrder.length && correctOrder.every((id, idx) => studentOrder[idx] === id);
    return {
      maxPoints: allocatedPoints,
      awardedPoints: isMatch ? allocatedPoints : 0,
      isCorrect: isMatch,
      explanation: gradingConfig?.explanation,
      gradingMethod: "automatic"
    };
  }
};
var fillBlankPlugin = {
  type: "fill_blank",
  defaultGradingMethod: "automatic",
  supportsAutomaticGrading: true,
  validateDefinition(content, gradingConfig) {
    const acceptable = gradingConfig?.payload?.acceptableBlanks;
    if (!acceptable || typeof acceptable !== "object") {
      throw EduSpaceError.validationError("Fill Blank question must define acceptableBlanks map");
    }
  },
  validateResponse(response) {
    const blanks = response?.blanks || response;
    if (!blanks || typeof blanks !== "object") {
      throw EduSpaceError.validationError("Fill Blank response must provide blanks map");
    }
  },
  evaluate(response, content, gradingConfig, allocatedPoints) {
    const studentBlanks = response?.blanks || response || {};
    const acceptable = gradingConfig?.payload?.acceptableBlanks || {};
    const blankKeys = Object.keys(acceptable);
    let correctCount = 0;
    const breakdown = {};
    for (const key of blankKeys) {
      const allowed = acceptable[key] || [];
      const submitted = String(studentBlanks[key] || "").trim().toLowerCase();
      const isMatch = allowed.some((a) => String(a).trim().toLowerCase() === submitted);
      if (isMatch) correctCount++;
      breakdown[key] = isMatch ? 1 : 0;
    }
    const total = Math.max(1, blankKeys.length);
    const awardedPoints = Number((correctCount / total * allocatedPoints).toFixed(3));
    const isAllCorrect = correctCount === total;
    return {
      maxPoints: allocatedPoints,
      awardedPoints,
      isCorrect: isAllCorrect,
      partialBreakdown: breakdown,
      explanation: gradingConfig?.explanation,
      gradingMethod: "automatic"
    };
  }
};
var multiPartPlugin = {
  type: "multi_part",
  defaultGradingMethod: "automatic",
  supportsAutomaticGrading: true,
  validateDefinition(content, gradingConfig) {
    if (!content || !Array.isArray(content.parts) || content.parts.length === 0) {
      throw EduSpaceError.validationError("Multi-part question must define at least one part");
    }
  },
  validateResponse(response) {
    if (response === void 0 || response === null) {
      throw EduSpaceError.validationError("Multi-part response cannot be empty");
    }
  },
  evaluate(response, content, gradingConfig, allocatedPoints) {
    const parts = content?.parts || [];
    let awardedTotal = 0;
    let allCorrect = true;
    let needsManual = false;
    const partialBreakdown = {};
    const studentMap = response && typeof response === "object" ? response : {};
    for (const part of parts) {
      const partAllocated = typeof part.allocatedPoints === "number" ? part.allocatedPoints : allocatedPoints / (parts.length || 1);
      const partResponse = studentMap[part.partId] ?? studentMap[part.id];
      const partType = part.type || "single_choice";
      const partPlugin = defaultQuestionRegistry.has(partType) ? defaultQuestionRegistry.get(partType) : singleChoicePlugin;
      const partEval = partPlugin.evaluate(
        partResponse,
        part.contentPayload || {},
        part.gradingPayload || {},
        partAllocated
      );
      awardedTotal += partEval.awardedPoints;
      partialBreakdown[part.partId || part.id] = partEval.awardedPoints;
      if (!partEval.isCorrect) allCorrect = false;
      if (partEval.needsManualReview) needsManual = true;
    }
    return {
      maxPoints: allocatedPoints,
      awardedPoints: Number(awardedTotal.toFixed(3)),
      isCorrect: allCorrect,
      partialBreakdown,
      explanation: gradingConfig?.explanation,
      gradingMethod: needsManual ? "manual" : "automatic",
      needsManualReview: needsManual
    };
  }
};
var QuestionRegistry = class {
  constructor() {
    this.plugins = /* @__PURE__ */ new Map();
    this.register(singleChoicePlugin);
    this.register(multipleChoicePlugin);
    this.register(trueFalsePlugin);
    this.register(shortAnswerPlugin);
    this.register(numericPlugin);
    this.register(essayPlugin);
    this.register(matchingPlugin);
    this.register(orderingPlugin);
    this.register(fillBlankPlugin);
  }
  register(plugin) {
    this.plugins.set(plugin.type, plugin);
  }
  get(type) {
    if (type === "multi_part") {
      return multiPartPlugin;
    }
    const plugin = this.plugins.get(type);
    if (!plugin) {
      throw EduSpaceError.validationError(`Unsupported question type: '${type}'`);
    }
    return plugin;
  }
  has(type) {
    if (type === "multi_part") return true;
    return this.plugins.has(type);
  }
  getSupportedTypes() {
    return Array.from(this.plugins.keys());
  }
};
var defaultQuestionRegistry = new QuestionRegistry();

// src/edu/engine/grading/gradingRegistry.ts
var GRADING_CAPABILITIES = {
  automatic: {
    method: "automatic",
    canFinalizeOfficialScore: true,
    requiresTeacherReview: false,
    description: "Deterministic rule-based machine grading for objective question types."
  },
  manual: {
    method: "manual",
    canFinalizeOfficialScore: true,
    requiresTeacherReview: true,
    description: "Human instructor evaluation with rubric feedback and score allocation."
  },
  ai_assisted: {
    method: "ai_assisted",
    canFinalizeOfficialScore: false,
    requiresTeacherReview: true,
    description: "AI-generated assessment suggestion. CANNOT finalize official grade without human teacher approval."
  },
  hybrid: {
    method: "hybrid",
    canFinalizeOfficialScore: false,
    requiresTeacherReview: true,
    description: "Combination of automatic objective grading with pending manual essay review."
  }
};
var GradingRegistry = class {
  getDescriptor(method) {
    const desc = GRADING_CAPABILITIES[method];
    if (!desc) {
      throw EduSpaceError.validationError(`Unknown grading method: '${method}'`);
    }
    return desc;
  }
  /**
   * Asserts whether a given grading result can be officially finalized.
   * Rejects AI-assisted scores if no human reviewer is specified.
   */
  assertCanFinalize(method, reviewerCodeId) {
    const descriptor = this.getDescriptor(method);
    if (descriptor.requiresTeacherReview && !reviewerCodeId) {
      throw EduSpaceError.forbidden(
        `Grading method '${method}' requires human teacher review and cannot be automatically finalized without a reviewerCodeId`
      );
    }
  }
};
var defaultGradingRegistry = new GradingRegistry();

// src/edu/engine/grading/gradingEngine.ts
var GradingEngine = class {
  constructor(registry = defaultQuestionRegistry) {
    this.registry = registry;
  }
  /**
   * Evaluates a submission and generates an authoritative GradingRecord.
   */
  evaluateSubmission(session, submission, versions, questions) {
    const vMap = versions instanceof Map ? versions : new Map(Object.entries(versions));
    const qMap = questions instanceof Map ? questions : questions ? new Map(Object.entries(questions)) : void 0;
    const answerMap = /* @__PURE__ */ new Map();
    for (const ans of submission.answers) {
      answerMap.set(ans.questionId, ans.responsePayload);
    }
    const detailedQuestions = [];
    let totalScore = 0;
    let maxPossibleScore = 0;
    let hasManual = false;
    let hasAutomatic = false;
    const selectedChoiceIds = submission.selectedChoiceQuestionIds || session.autosaveState?.selectedChoiceQuestionIds;
    const choiceIdSet = selectedChoiceIds ? new Set(selectedChoiceIds) : null;
    for (const qRef of session.questionVersionReferences) {
      const isChoiceQuestion = !!qRef.choiceGroupId;
      let isQuestionSelected = true;
      if (isChoiceQuestion) {
        if (choiceIdSet) {
          isQuestionSelected = choiceIdSet.has(qRef.questionId);
        } else {
          const resp = answerMap.get(qRef.questionId);
          isQuestionSelected = resp !== void 0 && resp !== null && resp !== "";
        }
      }
      if (!isQuestionSelected) {
        detailedQuestions.push({
          questionId: qRef.questionId,
          questionVersionId: qRef.questionVersionId,
          maxPoints: 0,
          awardedPoints: 0,
          isCorrect: false,
          teacherFeedback: "Kh\xF4ng ch\u1ECDn (c\xE2u h\u1ECFi t\u1EF1 ch\u1ECDn)",
          gradingMethod: "automatic"
        });
        continue;
      }
      const version = vMap.get(qRef.questionVersionId);
      if (!version) {
        throw EduSpaceError.validationError(
          `Authoritative QuestionVersion '${qRef.questionVersionId}' not found during grading`
        );
      }
      let qType = "single_choice";
      if (Array.isArray(version.content?.parts) && version.content.parts.length > 0) {
        qType = "multi_part";
      } else if (qMap && qMap.has(qRef.questionId)) {
        qType = qMap.get(qRef.questionId).type;
      } else if (version.type) {
        qType = version.type;
      } else if (version.content?.type) {
        qType = version.content.type;
      }
      const plugin = this.registry.get(qType);
      const studentResponse = answerMap.get(qRef.questionId);
      const evalResult = plugin.evaluate(
        studentResponse,
        version.content.payload || version.content,
        version.gradingConfig,
        qRef.allocatedPoints
      );
      maxPossibleScore += evalResult.maxPoints;
      totalScore += evalResult.awardedPoints;
      if (evalResult.gradingMethod === "manual" || evalResult.needsManualReview) {
        hasManual = true;
      } else {
        hasAutomatic = true;
      }
      const detail = {
        questionId: qRef.questionId,
        questionVersionId: qRef.questionVersionId,
        maxPoints: evalResult.maxPoints,
        awardedPoints: evalResult.awardedPoints,
        isCorrect: evalResult.isCorrect,
        partialBreakdown: evalResult.partialBreakdown,
        teacherFeedback: void 0,
        gradingMethod: evalResult.gradingMethod
      };
      detailedQuestions.push(detail);
    }
    let overallGradingMethod = "automatic";
    if (hasManual && hasAutomatic) {
      overallGradingMethod = "hybrid";
    } else if (hasManual) {
      overallGradingMethod = "manual";
    }
    totalScore = Number(totalScore.toFixed(3));
    maxPossibleScore = Number(maxPossibleScore.toFixed(3));
    return {
      id: session.id,
      // Idempotency key: session.id === submission.id === gradingRecord.id
      schemaVersion: 1,
      submissionId: submission.id,
      sessionId: session.id,
      examId: session.examId,
      studentCodeId: session.studentCodeId,
      overallGradingMethod,
      gradedByCodeId: overallGradingMethod === "automatic" ? "system" : null,
      detailedQuestions,
      totalScore,
      maxPossibleScore,
      percentage: maxPossibleScore > 0 ? Number((totalScore / maxPossibleScore * 100).toFixed(2)) : 0,
      isFinalized: overallGradingMethod === "automatic",
      gradedAt: (/* @__PURE__ */ new Date()).toISOString(),
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
};
var defaultGradingEngine = new GradingEngine();

// src/edu/engine/state/sessionStateMachine.ts
var VALID_TRANSITIONS = {
  created: ["in_progress", "cancelled"],
  in_progress: ["submitted", "expired", "cancelled"],
  submitted: ["grading", "graded"],
  grading: ["graded"],
  graded: [],
  // Terminal
  expired: ["grading", "graded"],
  // Autosaved answers can still be graded
  cancelled: []
  // Terminal
};
var SessionStateMachine = class {
  /**
   * Checks if a transition from currentState to targetState is permitted.
   */
  canTransition(currentState, targetState) {
    const allowed = VALID_TRANSITIONS[currentState] || [];
    return allowed.includes(targetState);
  }
  /**
   * Transitions from currentState to targetState.
   * Throws EduSpaceError(CONFLICT / FORBIDDEN) if transition is disallowed.
   */
  transition(currentState, targetState) {
    if (currentState === targetState) {
      return currentState;
    }
    if (!this.canTransition(currentState, targetState)) {
      if (currentState === "graded" || currentState === "submitted") {
        throw EduSpaceError.submissionClosed(
          `Cannot transition exam session from '${currentState}' to '${targetState}': session is closed`
        );
      }
      if (currentState === "expired") {
        throw EduSpaceError.sessionExpired(
          `Cannot transition expired exam session to '${targetState}'`
        );
      }
      throw EduSpaceError.conflict(
        `Invalid session state transition: cannot transition from '${currentState}' to '${targetState}'`
      );
    }
    return targetState;
  }
};
var defaultSessionStateMachine = new SessionStateMachine();

// src/edu/engine/timer/serverTimer.ts
var ServerTimer = class {
  /**
   * Computes official ISO expiresAt timestamp given start time and duration.
   */
  computeExpiresAt(startedAtIso, options) {
    const started = new Date(startedAtIso).getTime();
    const durationMs = options.durationMinutes * 60 * 1e3;
    const bufferMs = (options.bufferSeconds ?? 30) * 1e3;
    const expiresMs = started + durationMs + bufferMs;
    return new Date(expiresMs).toISOString();
  }
  /**
   * Evaluates whether the session has expired given current server time.
   */
  isExpired(expiresAtIso, serverNow = /* @__PURE__ */ new Date(), gracePeriodSeconds = 0) {
    const expiresMs = new Date(expiresAtIso).getTime();
    const nowMs = typeof serverNow === "string" ? new Date(serverNow).getTime() : serverNow.getTime();
    const graceMs = gracePeriodSeconds * 1e3;
    return nowMs > expiresMs + graceMs;
  }
  /**
   * Returns remaining seconds until expiration, clamped to 0.
   */
  getRemainingSeconds(expiresAtIso, serverNow = /* @__PURE__ */ new Date()) {
    const expiresMs = new Date(expiresAtIso).getTime();
    const nowMs = typeof serverNow === "string" ? new Date(serverNow).getTime() : serverNow.getTime();
    const diff = Math.floor((expiresMs - nowMs) / 1e3);
    return Math.max(0, diff);
  }
};
var defaultServerTimer = new ServerTimer();

// src/edu/engine/validation/questionValidator.ts
var QuestionValidator = class {
  constructor(registry = defaultQuestionRegistry) {
    this.registry = registry;
  }
  /**
   * Validates Question and its active QuestionVersion.
   * Throws EduSpaceError(VALIDATION_ERROR) on invalid input.
   */
  validate(question, version) {
    if (!question || typeof question !== "object") {
      throw EduSpaceError.validationError("Question must be a non-null object");
    }
    if (!question.id) {
      throw EduSpaceError.validationError("Question must have an id");
    }
    if (!question.type) {
      throw EduSpaceError.validationError(`Question '${question.id}' is missing type`);
    }
    if (!version || typeof version !== "object") {
      throw EduSpaceError.validationError(`Missing QuestionVersion for question '${question.id}'`);
    }
    if (version.questionId !== question.id) {
      throw EduSpaceError.validationError(
        `Version questionId '${version.questionId}' does not match question id '${question.id}'`
      );
    }
    const prompt = version.content?.prompt?.trim();
    if (!prompt) {
      throw EduSpaceError.validationError(`Question '${question.id}' content.prompt cannot be empty`);
    }
    const plugin = this.registry.get(question.type);
    plugin.validateDefinition(version.content?.payload, version.gradingConfig);
  }
};
var defaultQuestionValidator = new QuestionValidator();

// src/edu/engine/validation/examValidator.ts
var ExamValidator = class {
  constructor(questionValidator = defaultQuestionValidator) {
    this.questionValidator = questionValidator;
  }
  /**
   * Validates the exam and its referenced questions and versions.
   */
  validate(exam, context) {
    if (!exam || typeof exam !== "object") {
      throw EduSpaceError.validationError("Exam must be a non-null object");
    }
    if (!exam.id || !exam.title?.trim()) {
      throw EduSpaceError.validationError("Exam must define a valid id and non-empty title");
    }
    if (exam.status === "archived") {
      throw EduSpaceError.validationError(`Cannot execute archived exam '${exam.id}'`);
    }
    if (typeof exam.durationMinutes !== "number" || exam.durationMinutes <= 0) {
      throw EduSpaceError.validationError(`Exam '${exam.id}' durationMinutes must be a positive number`);
    }
    if (typeof exam.totalPoints !== "number" || exam.totalPoints <= 0) {
      throw EduSpaceError.validationError(`Exam '${exam.id}' totalPoints must be a positive number`);
    }
    if (!Array.isArray(exam.sections) || exam.sections.length === 0) {
      throw EduSpaceError.validationError(`Exam '${exam.id}' must have at least one section`);
    }
    const choiceGroups = [
      ...Array.isArray(exam.choiceGroups) ? exam.choiceGroups : [],
      ...exam.sections.flatMap((s) => Array.isArray(s.choiceGroups) ? s.choiceGroups : [])
    ];
    const choiceQuestionToGroupMap = /* @__PURE__ */ new Map();
    for (const cg of choiceGroups) {
      if (!cg.id || typeof cg.requiredCount !== "number" || cg.requiredCount <= 0) {
        throw EduSpaceError.validationError(`ChoiceGroup '${cg.id || "unnamed"}' must have positive requiredCount`);
      }
      if (!Array.isArray(cg.questionIds) || cg.questionIds.length < cg.requiredCount) {
        throw EduSpaceError.validationError(
          `ChoiceGroup '${cg.id}' questionIds count must be >= requiredCount (${cg.requiredCount})`
        );
      }
      for (const qid of cg.questionIds) {
        choiceQuestionToGroupMap.set(qid, cg);
      }
    }
    const sourceSetIds = /* @__PURE__ */ new Set();
    if (Array.isArray(exam.sourceSets)) {
      for (const ss of exam.sourceSets) {
        if (!ss.id || !ss.title?.trim()) {
          throw EduSpaceError.validationError("SourceSet must define a valid id and title");
        }
        sourceSetIds.add(ss.id);
      }
    }
    if (Array.isArray(exam.questionGroups)) {
      for (const qg of exam.questionGroups) {
        if (!qg.id) {
          throw EduSpaceError.validationError("QuestionGroup must define a valid id");
        }
        if (qg.sourceSetId && !sourceSetIds.has(qg.sourceSetId)) {
          throw EduSpaceError.validationError(`QuestionGroup '${qg.id}' references non-existent sourceSetId '${qg.sourceSetId}'`);
        }
      }
    }
    const seenQuestionIds = /* @__PURE__ */ new Set();
    const questionPointsMap = /* @__PURE__ */ new Map();
    for (const section of exam.sections) {
      if (!section.id || !section.title?.trim()) {
        throw EduSpaceError.validationError(`Exam '${exam.id}' contains a section without id or title`);
      }
      if (!Array.isArray(section.questions) || section.questions.length === 0) {
        throw EduSpaceError.validationError(
          `Exam '${exam.id}' section '${section.id}' has no questions`
        );
      }
      for (const qRef of section.questions) {
        if (!qRef.questionId || !qRef.questionVersionId) {
          throw EduSpaceError.validationError(
            `Section '${section.id}' has a question reference missing questionId or questionVersionId`
          );
        }
        if (typeof qRef.allocatedPoints !== "number" || qRef.allocatedPoints <= 0) {
          throw EduSpaceError.validationError(
            `Question '${qRef.questionId}' in section '${section.id}' must have positive allocatedPoints`
          );
        }
        if (seenQuestionIds.has(qRef.questionId)) {
          throw EduSpaceError.validationError(
            `Duplicate question '${qRef.questionId}' found in exam '${exam.id}'`
          );
        }
        seenQuestionIds.add(qRef.questionId);
        questionPointsMap.set(qRef.questionId, qRef.allocatedPoints);
        if (context) {
          const qMap = context.questions instanceof Map ? context.questions : new Map(Object.entries(context.questions));
          const vMap = context.versions instanceof Map ? context.versions : new Map(Object.entries(context.versions));
          const question = qMap.get(qRef.questionId);
          if (!question) {
            throw EduSpaceError.validationError(
              `Referenced question '${qRef.questionId}' was not found in resolved questions`
            );
          }
          const version = vMap.get(qRef.questionVersionId);
          if (!version) {
            throw EduSpaceError.validationError(
              `Referenced version '${qRef.questionVersionId}' was not found for question '${qRef.questionId}'`
            );
          }
          if (section.questionType && question.type !== section.questionType && question.type !== "multi_part" && !Array.isArray(version.content?.parts)) {
            throw EduSpaceError.validationError(
              `Question '${qRef.questionId}' type '${question.type}' does not match section '${section.id}' type restriction '${section.questionType}'`
            );
          }
          this.questionValidator.validate(question, version);
        }
      }
    }
    let calculatedEffectivePoints = 0;
    const handledChoiceGroupIds = /* @__PURE__ */ new Set();
    for (const [qid, pts] of questionPointsMap.entries()) {
      const cg = choiceQuestionToGroupMap.get(qid);
      if (!cg) {
        calculatedEffectivePoints += pts;
      } else {
        if (!handledChoiceGroupIds.has(cg.id)) {
          handledChoiceGroupIds.add(cg.id);
          const groupQuestionPoints = cg.questionIds.map((id) => questionPointsMap.get(id) || 0).filter((p) => p > 0);
          const avgPts = groupQuestionPoints.length > 0 ? groupQuestionPoints.reduce((a, b) => a + b, 0) / groupQuestionPoints.length : 0;
          calculatedEffectivePoints += avgPts * cg.requiredCount;
        }
      }
    }
    const hasBlueprintSubset = exam.mode === "structured" && Array.isArray(exam.blueprint?.sections) && exam.blueprint.sections.some((blueprintSection) => {
      const sourceSection = exam.sections.find((section) => section.id === blueprintSection.id);
      const requested = blueprintSection.questionSelection?.count;
      return !!sourceSection && typeof requested === "number" && requested < sourceSection.questions.length;
    });
    if (!hasBlueprintSubset && Math.abs(calculatedEffectivePoints - exam.totalPoints) > 0.01) {
      throw EduSpaceError.validationError(
        `Effective exam points (${calculatedEffectivePoints.toFixed(2)}) does not match exam totalPoints (${exam.totalPoints.toFixed(2)})`
      );
    }
  }
};
var defaultExamValidator = new ExamValidator();

// src/edu/engine/plan/examPlanner.ts
var ExamPlanner = class {
  constructor(examValidator = defaultExamValidator) {
    this.examValidator = examValidator;
  }
  /**
   * Generates a deterministic ExamExecutionPlan.
   * Does NOT mutate the input Exam or QuestionVersion objects.
   */
  createExecutionPlan(exam, versions, attemptSeed, questions) {
    const vMap = versions instanceof Map ? versions : new Map(Object.entries(versions));
    const qMap = questions instanceof Map ? questions : questions ? new Map(Object.entries(questions)) : void 0;
    if (qMap) {
      this.examValidator.validate(exam, { questions: qMap, versions: vMap });
    } else {
      this.examValidator.validate(exam);
    }
    const choiceGroupMap = /* @__PURE__ */ new Map();
    if (Array.isArray(exam.choiceGroups)) {
      for (const cg of exam.choiceGroups) {
        for (const qid of cg.questionIds || []) {
          choiceGroupMap.set(qid, cg.id);
        }
      }
    }
    for (const sec of exam.sections) {
      if (Array.isArray(sec.choiceGroups)) {
        for (const cg of sec.choiceGroups) {
          for (const qid of cg.questionIds || []) {
            choiceGroupMap.set(qid, cg.id);
          }
        }
      }
    }
    const rng = createDeterministicRng(attemptSeed);
    const blueprintSections = new Map(
      exam.mode === "structured" && Array.isArray(exam.blueprint?.sections) ? exam.blueprint.sections.map((blueprintSection) => [blueprintSection.id, blueprintSection]) : []
    );
    const planSections = [];
    for (const section of exam.sections) {
      let qRefs = [...section.questions];
      const blueprintSection = blueprintSections.get(section.id);
      const requestedCount = blueprintSection?.questionSelection?.count;
      if (typeof requestedCount === "number" && Number.isFinite(requestedCount)) {
        const count = Math.max(0, Math.min(qRefs.length, Math.floor(requestedCount)));
        if (count === 0) {
          continue;
        }
        if (count < qRefs.length) {
          const strategy = blueprintSection.questionSelection.strategy || "random";
          qRefs = strategy === "fixed" ? qRefs.slice(0, count) : deterministicShuffle(qRefs, rng).slice(0, count);
        }
      }
      if (exam.policy?.shuffleQuestions) {
        qRefs = deterministicShuffle(qRefs, rng);
      }
      const planQuestions = [];
      for (let idx = 0; idx < qRefs.length; idx++) {
        const qRef = qRefs[idx];
        const version = vMap.get(qRef.questionVersionId);
        if (!version) {
          throw EduSpaceError.validationError(
            `QuestionVersion '${qRef.questionVersionId}' missing for question '${qRef.questionId}'`
          );
        }
        const contentPayloadClone = JSON.parse(JSON.stringify(version.content.payload || {}));
        if (exam.policy?.shuffleOptions && (section.questionType === "single_choice" || section.questionType === "multiple_choice" || Array.isArray(contentPayloadClone.options))) {
          if (Array.isArray(contentPayloadClone.options) && contentPayloadClone.shuffleOptions !== false) {
            contentPayloadClone.options = deterministicShuffle(contentPayloadClone.options, rng);
          }
        }
        let resolvedType = section.questionType;
        if (Array.isArray(version.content.parts) && version.content.parts.length > 0) {
          resolvedType = "multi_part";
        } else if (qMap && qMap.has(qRef.questionId)) {
          resolvedType = qMap.get(qRef.questionId).type;
        }
        const choiceGroupId = qRef.choiceGroupId || choiceGroupMap.get(qRef.questionId);
        const planQ = {
          questionId: qRef.questionId,
          questionVersionId: qRef.questionVersionId,
          // Pinned immutable version ID
          type: resolvedType,
          prompt: version.content.prompt,
          mediaAssets: version.content.mediaAssets ? JSON.parse(JSON.stringify(version.content.mediaAssets)) : void 0,
          blocks: version.content.blocks ? JSON.parse(JSON.stringify(version.content.blocks)) : void 0,
          sourceSetId: version.content.sourceSetId || qRef.sourceSetId || (qMap ? qMap.get(qRef.questionId)?.sourceSetId : void 0),
          groupId: version.content.groupId || qRef.groupId || (qMap ? qMap.get(qRef.questionId)?.groupId : void 0),
          choiceGroupId,
          parts: version.content.parts ? JSON.parse(JSON.stringify(version.content.parts)) : void 0,
          contentPayload: contentPayloadClone,
          allocatedPoints: qRef.allocatedPoints,
          orderIndex: idx,
          sectionId: section.id
        };
        planQuestions.push(planQ);
      }
      planSections.push({
        id: section.id,
        title: section.title,
        description: section.description,
        sectionOrder: section.sectionOrder,
        questionType: section.questionType,
        sourceSetIds: section.sourceSetIds ? [...section.sourceSetIds] : void 0,
        choiceGroups: section.choiceGroups ? JSON.parse(JSON.stringify(section.choiceGroups)) : void 0,
        required: section.required,
        questions: planQuestions
      });
    }
    return {
      examId: exam.id,
      attemptSeed,
      title: exam.title,
      description: exam.description,
      subjectId: exam.subjectId,
      grade: exam.grade,
      durationMinutes: exam.durationMinutes,
      totalPoints: exam.totalPoints,
      mode: exam.mode || "full",
      sections: planSections,
      sourceSets: exam.sourceSets ? JSON.parse(JSON.stringify(exam.sourceSets)) : void 0,
      questionGroups: exam.questionGroups ? JSON.parse(JSON.stringify(exam.questionGroups)) : void 0,
      choiceGroups: exam.choiceGroups ? JSON.parse(JSON.stringify(exam.choiceGroups)) : void 0,
      questionPools: exam.questionPools ? JSON.parse(JSON.stringify(exam.questionPools)) : void 0,
      blueprint: exam.blueprint ? JSON.parse(JSON.stringify(exam.blueprint)) : void 0,
      policy: JSON.parse(JSON.stringify(exam.policy || {})),
      generatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
};
var defaultExamPlanner = new ExamPlanner();

// src/edu/engine/submission/submissionValidator.ts
var SubmissionValidator = class {
  constructor(registry = defaultQuestionRegistry) {
    this.registry = registry;
  }
  /**
   * Validates submitted answers against session and question version definitions.
   * Strips out any untrusted client-supplied scores or tampering attempts.
   */
  validateSubmission(session, submittedAnswers, versions) {
    if (!session || typeof session !== "object") {
      throw EduSpaceError.validationError("Invalid session reference");
    }
    if (!Array.isArray(submittedAnswers)) {
      throw EduSpaceError.validationError("Submitted answers must be an array");
    }
    const vMap = versions instanceof Map ? versions : new Map(Object.entries(versions));
    const sessionQuestionMap = /* @__PURE__ */ new Map();
    for (const qRef of session.questionVersionReferences) {
      sessionQuestionMap.set(qRef.questionId, { questionVersionId: qRef.questionVersionId });
    }
    const seenQuestionIds = /* @__PURE__ */ new Set();
    const sanitizedAnswers = [];
    for (let idx = 0; idx < submittedAnswers.length; idx++) {
      const item = submittedAnswers[idx];
      if (!item || typeof item !== "object") {
        throw EduSpaceError.validationError(`Submitted answer at index ${idx} is not an object`);
      }
      const qId = item.questionId;
      const vId = item.questionVersionId;
      if (!qId || typeof qId !== "string") {
        throw EduSpaceError.validationError(`Answer at index ${idx} is missing questionId`);
      }
      const sessionRef = sessionQuestionMap.get(qId);
      if (!sessionRef) {
        throw EduSpaceError.validationError(`Question '${qId}' is not part of exam session '${session.id}'`);
      }
      if (vId && vId !== sessionRef.questionVersionId) {
        throw EduSpaceError.validationError(
          `Tampered version ID '${vId}' for question '${qId}'. Pinned session version is '${sessionRef.questionVersionId}'`
        );
      }
      if (seenQuestionIds.has(qId)) {
        throw EduSpaceError.validationError(`Duplicate answer submission for question '${qId}'`);
      }
      seenQuestionIds.add(qId);
      const version = vMap.get(sessionRef.questionVersionId);
      if (!version) {
        throw EduSpaceError.validationError(
          `Authoritative QuestionVersion '${sessionRef.questionVersionId}' not found for question '${qId}'`
        );
      }
      const responsePayload = item.responsePayload !== void 0 ? item.responsePayload : item.response;
      if (responsePayload === void 0) {
        throw EduSpaceError.validationError(`Missing responsePayload for question '${qId}'`);
      }
      const questionType = version.type || version.content?.type;
      if (questionType && this.registry.has(questionType)) {
        const plugin = this.registry.get(questionType);
        plugin.validateResponse(responsePayload, version.content?.payload);
      }
      const sanitized = {
        questionId: qId,
        questionVersionId: sessionRef.questionVersionId,
        // Always use session's pinned version ID
        responsePayload: JSON.parse(JSON.stringify(responsePayload)),
        answeredAt: typeof item.answeredAt === "string" ? item.answeredAt : (/* @__PURE__ */ new Date()).toISOString(),
        timeSpentSeconds: typeof item.timeSpentSeconds === "number" ? Math.max(0, item.timeSpentSeconds) : void 0
      };
      sanitizedAnswers.push(sanitized);
    }
    return sanitizedAnswers;
  }
};
var defaultSubmissionValidator = new SubmissionValidator();

// src/edu/engine/result/resultBuilder.ts
var ResultBuilder = class {
  /**
   * Constructs a canonical Result record.
   */
  buildResult(session, submission, gradingRecord, options) {
    const passThreshold = options.passPoints ?? 5;
    const isPassed = gradingRecord.totalScore >= passThreshold;
    const sectionScoreMap = /* @__PURE__ */ new Map();
    const questionToSectionMap = /* @__PURE__ */ new Map();
    for (const qRef of session.questionVersionReferences) {
      questionToSectionMap.set(qRef.questionId, qRef.assignedSectionId);
      if (!sectionScoreMap.has(qRef.assignedSectionId)) {
        sectionScoreMap.set(qRef.assignedSectionId, { score: 0, maxScore: 0 });
      }
    }
    for (const dq of gradingRecord.detailedQuestions) {
      const secId = questionToSectionMap.get(dq.questionId) || "default";
      const current = sectionScoreMap.get(secId) || { score: 0, maxScore: 0 };
      current.score += dq.awardedPoints;
      current.maxScore += dq.maxPoints;
      sectionScoreMap.set(secId, current);
    }
    const sectionScores = [];
    for (const [secId, item] of sectionScoreMap.entries()) {
      sectionScores.push({
        sectionId: secId,
        sectionTitle: options.sectionTitles?.[secId] || `Ph\u1EA7n ${secId}`,
        score: Number(item.score.toFixed(3)),
        maxScore: Number(item.maxScore.toFixed(3))
      });
    }
    const startedTime = new Date(session.startedAt).getTime();
    const submittedTime = new Date(submission.submittedAt).getTime();
    const durationSeconds = Math.max(0, Math.floor((submittedTime - startedTime) / 1e3));
    const isFinal = gradingRecord.overallGradingMethod === "automatic";
    return {
      id: `res_${session.id}`,
      schemaVersion: 1,
      sessionId: session.id,
      examId: session.examId,
      assignmentId: session.assignmentId,
      classroomId: options.classroomId || null,
      studentCodeId: session.studentCodeId,
      studentNdid: options.studentNdid,
      // RAW STRING PRESERVED
      studentDisplayName: options.studentDisplayName,
      totalScore: gradingRecord.totalScore,
      maxScore: gradingRecord.maxPossibleScore,
      percentage: gradingRecord.percentage,
      passed: isPassed,
      sectionScores,
      attemptNumber: session.attemptNumber,
      startedAt: session.startedAt,
      submittedAt: submission.submittedAt,
      durationSeconds,
      status: options.isProvisional !== void 0 ? options.isProvisional ? "provisional" : "final" : isFinal ? "final" : "provisional",
      publishedToStudent: true,
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
};
var defaultResultBuilder = new ResultBuilder();

// src/edu/engine/pipeline/examEngine.ts
var ExamEngine = class {
  constructor(planner = defaultExamPlanner, examValidator = defaultExamValidator, submissionValidator = defaultSubmissionValidator, gradingEngine = defaultGradingEngine, resultBuilder = defaultResultBuilder, stateMachine = defaultSessionStateMachine, timer = defaultServerTimer, questionRegistry = defaultQuestionRegistry) {
    this.planner = planner;
    this.examValidator = examValidator;
    this.submissionValidator = submissionValidator;
    this.gradingEngine = gradingEngine;
    this.resultBuilder = resultBuilder;
    this.stateMachine = stateMachine;
    this.timer = timer;
    this.questionRegistry = questionRegistry;
  }
  /**
   * 1. Generates an immutable, deterministic execution plan from an Exam.
   */
  createPlan(exam, versions, attemptSeed, questions) {
    return this.planner.createExecutionPlan(exam, versions, attemptSeed, questions);
  }
  /**
   * 2. Initializes a new server-authoritative ExamSession.
   */
  startSession(plan, studentCodeId, options = {}) {
    const startedAt = options.serverNow ? typeof options.serverNow === "string" ? options.serverNow : options.serverNow.toISOString() : (/* @__PURE__ */ new Date()).toISOString();
    const expiresAt = this.timer.computeExpiresAt(startedAt, {
      durationMinutes: plan.durationMinutes,
      bufferSeconds: 30
    });
    const qRefs = [];
    for (const section of plan.sections) {
      for (const q of section.questions) {
        const questionReference = {
          questionId: q.questionId,
          questionVersionId: q.questionVersionId,
          assignedSectionId: section.id,
          allocatedPoints: q.allocatedPoints,
          orderIndex: q.orderIndex
        };
        if (q.choiceGroupId !== void 0) questionReference.choiceGroupId = q.choiceGroupId;
        if (q.groupId !== void 0) questionReference.groupId = q.groupId;
        qRefs.push(questionReference);
      }
    }
    const sessionId = `ses_${plan.examId}_${studentCodeId}_${Date.now()}`;
    const session = {
      id: sessionId,
      schemaVersion: 1,
      examId: plan.examId,
      assignmentId: options.assignmentId || null,
      studentCodeId,
      attemptNumber: options.attemptNumber || 1,
      startedAt,
      expiresAt,
      submittedAt: null,
      status: "in_progress",
      attemptSeed: plan.attemptSeed,
      questionVersionReferences: qRefs,
      securityContext: {
        tabSwitchCount: 0,
        ...options.clientIp !== void 0 ? { clientIp: options.clientIp } : {},
        ...options.userAgent !== void 0 ? { userAgent: options.userAgent } : {}
      },
      createdAt: startedAt,
      updatedAt: startedAt
    };
    return session;
  }
  /**
   * 3. Validates and packages an autosave payload.
   */
  autosave(session, answersPayload, answerVersion = 1, serverNow = /* @__PURE__ */ new Date()) {
    if (session.status !== "in_progress") {
      throw EduSpaceError.submissionClosed(`Cannot autosave: session status is '${session.status}'`);
    }
    if (this.timer.isExpired(session.expiresAt, serverNow)) {
      session.status = this.stateMachine.transition(session.status, "expired");
      throw EduSpaceError.sessionExpired("Cannot autosave: exam session has expired");
    }
    const savedAt = typeof serverNow === "string" ? serverNow : serverNow.toISOString();
    session.autosaveState = {
      lastSavedAt: savedAt,
      savedAnswersCount: Object.keys(answersPayload || {}).length,
      answersPayload: JSON.parse(JSON.stringify(answersPayload || {}))
    };
    session.updatedAt = savedAt;
    return {
      sessionId: session.id,
      answerVersion,
      answersPayload: session.autosaveState.answersPayload,
      savedAt
    };
  }
  /**
   * 4. Submits official student answers, closing the session.
   * STRICT: Rejects expired sessions and client-supplied scores.
   */
  submit(session, rawAnswers, versions, serverNow = /* @__PURE__ */ new Date()) {
    if (session.status !== "in_progress") {
      throw EduSpaceError.submissionClosed(`Cannot submit: session is already '${session.status}'`);
    }
    if (this.timer.isExpired(session.expiresAt, serverNow, 15)) {
      session.status = this.stateMachine.transition(session.status, "expired");
      throw EduSpaceError.sessionExpired("Exam submission rejected: time limit exceeded");
    }
    const sanitizedAnswers = this.submissionValidator.validateSubmission(session, rawAnswers, versions);
    const submittedAt = typeof serverNow === "string" ? serverNow : serverNow.toISOString();
    session.status = this.stateMachine.transition(session.status, "submitted");
    session.submittedAt = submittedAt;
    session.updatedAt = submittedAt;
    const submission = {
      id: session.id,
      // Idempotency key: session.id === submission.id
      schemaVersion: 1,
      sessionId: session.id,
      examId: session.examId,
      assignmentId: session.assignmentId,
      studentCodeId: session.studentCodeId,
      submittedAt,
      answers: sanitizedAnswers,
      createdAt: submittedAt
    };
    return { session, submission };
  }
  /**
   * 5. Grades the submission and generates authoritative GradingRecord.
   */
  grade(session, submission, versions, questions) {
    const currentState = session.status;
    if (currentState !== "submitted" && currentState !== "expired") {
      throw EduSpaceError.conflict(`Cannot grade session in '${currentState}' state`);
    }
    session.status = this.stateMachine.transition(currentState, "grading");
    const record = this.gradingEngine.evaluateSubmission(session, submission, versions, questions);
    session.status = this.stateMachine.transition(session.status, "graded");
    session.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    return record;
  }
  /**
   * 6. Builds the canonical Result record.
   */
  buildResult(session, submission, gradingRecord, options) {
    return this.resultBuilder.buildResult(session, submission, gradingRecord, options);
  }
};
var defaultExamEngine = new ExamEngine();

// src/edu/assessment/sanitizer.ts
var FORBIDDEN_KEYS = /* @__PURE__ */ new Set([
  "correctOptionId",
  "correctOptionIds",
  "correctAnswers",
  "acceptableAnswers",
  "exactValue",
  "tolerance",
  "correctPairs",
  "correctOrderIds",
  "rubricCriteria",
  "explanation",
  "gradingConfig",
  "scoringMethod",
  "partialScoreLadder"
]);
function removeForbiddenKeys(obj) {
  if (!obj || typeof obj !== "object") {
    return obj;
  }
  if (Array.isArray(obj)) {
    return obj.map(removeForbiddenKeys);
  }
  const clean = {};
  for (const [k, v] of Object.entries(obj)) {
    if (!FORBIDDEN_KEYS.has(k)) {
      clean[k] = removeForbiddenKeys(v);
    }
  }
  return clean;
}
function sanitizePlanQuestion(q) {
  const sanitized = {
    questionId: q.questionId,
    questionVersionId: q.questionVersionId,
    prompt: q.prompt,
    type: q.type,
    allocatedPoints: q.allocatedPoints,
    orderIndex: q.orderIndex
  };
  if (q.mediaAssets && q.mediaAssets.length > 0) {
    sanitized.mediaAssets = JSON.parse(JSON.stringify(q.mediaAssets));
  }
  if (q.blocks && q.blocks.length > 0) {
    sanitized.blocks = removeForbiddenKeys(JSON.parse(JSON.stringify(q.blocks)));
  }
  if (q.sourceSetId) sanitized.sourceSetId = q.sourceSetId;
  if (q.groupId) sanitized.groupId = q.groupId;
  if (q.choiceGroupId) sanitized.choiceGroupId = q.choiceGroupId;
  if (Array.isArray(q.parts) && q.parts.length > 0) {
    sanitized.parts = q.parts.map((p) => ({
      partId: p.partId,
      label: p.label,
      prompt: p.prompt,
      type: p.type,
      allocatedPoints: p.allocatedPoints,
      blocks: p.blocks ? removeForbiddenKeys(JSON.parse(JSON.stringify(p.blocks))) : void 0,
      contentPayload: removeForbiddenKeys(JSON.parse(JSON.stringify(p.contentPayload || {})))
    }));
  }
  const payload = q.contentPayload ? JSON.parse(JSON.stringify(q.contentPayload)) : {};
  switch (q.type) {
    case "single_choice":
    case "multiple_choice":
      if (Array.isArray(payload.options)) {
        sanitized.options = payload.options.map((opt) => ({
          id: String(opt.id),
          text: String(opt.text),
          ...opt.mediaAsset ? { mediaAsset: opt.mediaAsset } : {}
        }));
      }
      break;
    case "true_false":
      if (Array.isArray(payload.items)) {
        sanitized.items = payload.items.map((item) => ({
          id: String(item.id),
          text: String(item.text)
        }));
      }
      break;
    case "matching":
      if (Array.isArray(payload.leftColumn)) {
        sanitized.leftColumn = payload.leftColumn.map((item) => ({
          id: String(item.id),
          text: String(item.text)
        }));
      }
      if (Array.isArray(payload.rightColumn)) {
        sanitized.rightColumn = payload.rightColumn.map((item) => ({
          id: String(item.id),
          text: String(item.text)
        }));
      }
      break;
    case "ordering":
      if (Array.isArray(payload.items)) {
        sanitized.items = payload.items.map((item) => ({
          id: String(item.id),
          text: String(item.text)
        }));
      }
      break;
    case "fill_blank":
      if (payload.template) {
        sanitized.template = String(payload.template);
      }
      break;
    case "short_answer":
    case "numeric":
      if (payload.placeholder) {
        sanitized.placeholder = String(payload.placeholder);
      }
      if (payload.unitLabel) {
        sanitized.unitLabel = String(payload.unitLabel);
      }
      break;
    case "essay":
      if (payload.minWords) sanitized.minWords = payload.minWords;
      if (payload.maxWords) sanitized.maxWords = payload.maxWords;
      if (payload.attachmentAllowed !== void 0) {
        sanitized.attachmentAllowed = payload.attachmentAllowed;
      }
      break;
  }
  return removeForbiddenKeys(sanitized);
}
function sanitizeExecutionPlan(plan) {
  const sections = plan.sections.map((section) => ({
    id: section.id,
    title: section.title,
    sourceSetIds: section.sourceSetIds ? [...section.sourceSetIds] : void 0,
    choiceGroups: section.choiceGroups ? removeForbiddenKeys(JSON.parse(JSON.stringify(section.choiceGroups))) : void 0,
    required: section.required,
    questions: section.questions.map((q) => sanitizePlanQuestion(q))
  }));
  return {
    id: plan.examId,
    title: plan.title,
    durationMinutes: plan.durationMinutes,
    totalPoints: plan.totalPoints,
    mode: plan.mode,
    sourceSets: plan.sourceSets ? removeForbiddenKeys(JSON.parse(JSON.stringify(plan.sourceSets))) : void 0,
    questionGroups: plan.questionGroups ? removeForbiddenKeys(JSON.parse(JSON.stringify(plan.questionGroups))) : void 0,
    choiceGroups: plan.choiceGroups ? removeForbiddenKeys(JSON.parse(JSON.stringify(plan.choiceGroups))) : void 0,
    sections
  };
}

// src/edu/assessment/sessionService.ts
var ExamSessionService = class {
  constructor(deps) {
    this.examRepo = deps.examRepo;
    this.questionRepo = deps.questionRepo;
    this.sessionRepo = deps.sessionRepo;
    this.submissionRepo = deps.submissionRepo;
    this.resultRepo = deps.resultRepo;
    this.classroomRepo = deps.classroomRepo;
    this.assignmentRepo = deps.assignmentRepo;
    this.engine = deps.engine || defaultExamEngine;
  }
  /**
   * Helper to format serverNow timestamp consistently.
   */
  resolveServerNow(serverNow) {
    if (!serverNow) return (/* @__PURE__ */ new Date()).toISOString();
    return typeof serverNow === "string" ? serverNow : serverNow.toISOString();
  }
  /**
   * Resolves a session's immutable question references concurrently.  Fetching
   * the parent exam first also hydrates the shared V2/V3 quiz cache when this
   * request lands on a fresh serverless instance (for example, at submit).
   */
  async resolveQuestionReferences(examId, references, strict = true) {
    await this.examRepo.getById(examId);
    const resolved = await Promise.all(references.map(async (reference) => {
      const [question, version] = await Promise.all([
        this.questionRepo.getById(reference.questionId),
        this.questionRepo.getVersion(reference.questionId, reference.questionVersionId)
      ]);
      return { reference, question, version };
    }));
    const questions = /* @__PURE__ */ new Map();
    const versions = /* @__PURE__ */ new Map();
    for (const { reference, question, version } of resolved) {
      if (!question && strict) {
        throw EduSpaceError.notFound(`Question not found: ${reference.questionId}`);
      }
      if (!version && strict) {
        throw EduSpaceError.notFound(
          `Question version not found: ${reference.questionId} (${reference.questionVersionId})`
        );
      }
      if (question) questions.set(question.id, question);
      if (version) versions.set(version.id, version);
    }
    return { questions, versions };
  }
  /**
   * 1. Starts a new server-authoritative exam session.
   */
  async startSession(userContext, request, serverNow) {
    if (!userContext || !userContext.codeId) {
      throw EduSpaceError.unauthenticated("Authentication required to start exam session");
    }
    const nowStr = this.resolveServerNow(serverNow);
    const exam = await this.examRepo.getById(request.examId);
    if (!exam) {
      throw EduSpaceError.notFound(`Exam not found: ${request.examId}`);
    }
    if (exam.status === "archived") {
      throw EduSpaceError.conflict("Cannot start session: Exam has been archived");
    }
    if (exam.visibility === "private") {
      const isPrivileged = userContext.role === "admin" || userContext.adminLevel === "owner" || userContext.codeId === "0000" || userContext.codeId === exam.creatorCodeId;
      if (!isPrivileged) throw EduSpaceError.forbidden("This exam is private");
    }
    if (exam.visibility === "classroom" && exam.targetClassroomIds && exam.targetClassroomIds.length > 0) {
      const isPrivileged = userContext.role === "admin" || userContext.codeId === exam.creatorCodeId;
      if (!isPrivileged && this.classroomRepo) {
        let isEnrolledInAny = false;
        for (const cId of exam.targetClassroomIds) {
          const members = await this.classroomRepo.getMembers(cId);
          if (members.some((m) => m.studentCodeId === userContext.codeId)) {
            isEnrolledInAny = true;
            break;
          }
        }
        if (!isEnrolledInAny) {
          throw EduSpaceError.forbidden("You are not enrolled in any classroom assigned to this exam");
        }
      }
    }
    if (exam.visibility === "public") {
      const isPrivileged = userContext.role === "admin" || userContext.codeId === exam.creatorCodeId;
      if (!isPrivileged && exam.moderationStatus !== "approved") {
        throw EduSpaceError.forbidden("Exam is pending review and cannot be taken yet");
      }
    }
    if (exam.policy?.openTime && nowStr < exam.policy.openTime) {
      throw EduSpaceError.forbidden(`Exam is not open yet (opens at ${exam.policy.openTime})`);
    }
    if (exam.policy?.deadlineTime && nowStr > exam.policy.deadlineTime) {
      throw EduSpaceError.sessionExpired(`Exam deadline has passed (closed at ${exam.policy.deadlineTime})`);
    }
    const existingResults = await this.resultRepo.listByStudent(userContext.codeId, { examId: exam.id });
    const currentAttemptCount = existingResults.length;
    if (exam.policy?.maxAttempts && currentAttemptCount >= exam.policy.maxAttempts) {
      throw EduSpaceError.forbidden(`Maximum exam attempts (${exam.policy.maxAttempts}) reached`);
    }
    const examReferences = exam.sections.flatMap((section) => section.questions.map((qItem) => ({
      questionId: qItem.questionId,
      questionVersionId: qItem.questionVersionId
    })));
    const { questions: questionsMap, versions: versionsMap } = await this.resolveQuestionReferences(
      exam.id,
      examReferences
    );
    const attemptSeed = `seed_${exam.id}_${userContext.codeId}_${Date.now()}_${Math.floor(Math.random() * 1e6).toString(36)}`;
    const plan = this.engine.createPlan(exam, versionsMap, attemptSeed, questionsMap);
    const session = this.engine.startSession(plan, userContext.codeId, {
      assignmentId: request.assignmentId,
      attemptNumber: currentAttemptCount + 1,
      serverNow: nowStr,
      clientIp: userContext.clientIp,
      userAgent: userContext.userAgent
    });
    await this.sessionRepo.createSession(session);
    const sanitizedExam = sanitizeExecutionPlan(plan);
    return {
      success: true,
      sessionId: session.id,
      startedAt: session.startedAt,
      expiresAt: session.expiresAt,
      serverNow: nowStr,
      attemptSeed: session.attemptSeed,
      exam: sanitizedExam
    };
  }
  /**
   * 2. Resumes an in-progress session (e.g. after network drop or page reload).
   */
  async resumeSession(userContext, sessionId, serverNow) {
    if (!userContext || !userContext.codeId) {
      throw EduSpaceError.unauthenticated("Authentication required");
    }
    const session = await this.sessionRepo.getById(sessionId);
    if (!session) {
      throw EduSpaceError.notFound(`Exam session not found: ${sessionId}`);
    }
    if (session.studentCodeId !== userContext.codeId) {
      throw EduSpaceError.forbidden("You do not own this exam session");
    }
    const nowStr = this.resolveServerNow(serverNow);
    if (session.status === "in_progress") {
      if (this.engine.timer.isExpired(session.expiresAt, nowStr)) {
        session.status = this.engine.stateMachine.transition(session.status, "expired");
        session.updatedAt = nowStr;
        await this.sessionRepo.updateSession(session);
        throw EduSpaceError.sessionExpired("Exam session has expired");
      }
    } else if (session.status === "expired") {
      throw EduSpaceError.sessionExpired("Exam session has expired");
    } else if (session.status === "submitted" || session.status === "grading" || session.status === "graded") {
      throw EduSpaceError.submissionClosed("Exam session is already submitted");
    } else if (session.status === "cancelled") {
      throw EduSpaceError.conflict("Exam session has been cancelled");
    }
    const exam = await this.examRepo.getById(session.examId);
    if (!exam) {
      throw EduSpaceError.notFound(`Underlying exam not found: ${session.examId}`);
    }
    const { questions: questionsMap, versions: versionsMap } = await this.resolveQuestionReferences(
      session.examId,
      session.questionVersionReferences,
      false
    );
    const plan = this.engine.createPlan(exam, versionsMap, session.attemptSeed, questionsMap);
    const sanitizedExam = sanitizeExecutionPlan(plan);
    return {
      success: true,
      sessionId: session.id,
      status: session.status,
      startedAt: session.startedAt,
      expiresAt: session.expiresAt,
      serverNow: nowStr,
      attemptSeed: session.attemptSeed,
      exam: sanitizedExam,
      autosaveState: session.autosaveState
    };
  }
  /**
   * 3. Autosaves answer state periodically.
   * Strict contract: Accepts answers only, validates question IDs, never finalizes exam.
   */
  async autosave(userContext, sessionId, payload, serverNow) {
    if (!userContext || !userContext.codeId) {
      throw EduSpaceError.unauthenticated("Authentication required");
    }
    const session = await this.sessionRepo.getById(sessionId);
    if (!session) {
      throw EduSpaceError.notFound(`Exam session not found: ${sessionId}`);
    }
    if (session.studentCodeId !== userContext.codeId) {
      throw EduSpaceError.forbidden("You do not own this exam session");
    }
    const nowStr = this.resolveServerNow(serverNow);
    const allowedQuestionIds = new Set(session.questionVersionReferences.map((r) => r.questionId));
    const rawAnswers = payload.answersPayload || {};
    for (const qId of Object.keys(rawAnswers)) {
      if (!allowedQuestionIds.has(qId)) {
        throw EduSpaceError.validation(`Unknown question ID in autosave payload: ${qId}`);
      }
    }
    const envelope = this.engine.autosave(session, rawAnswers, payload.answerVersion || 1, nowStr);
    if (Array.isArray(payload.selectedChoiceQuestionIds) && session.autosaveState) {
      session.autosaveState.selectedChoiceQuestionIds = payload.selectedChoiceQuestionIds;
    }
    await this.sessionRepo.updateSession(session);
    return {
      success: true,
      sessionId: session.id,
      savedAt: envelope.savedAt,
      savedAnswersCount: session.autosaveState?.savedAnswersCount || 0,
      answerVersion: envelope.answerVersion,
      selectedChoiceQuestionIds: session.autosaveState?.selectedChoiceQuestionIds
    };
  }
  /**
   * 4. Officially submits exam session, executes server-side auto-grading, and builds Result.
   * STRICT: Enforces ownership, 15s grace period, strips client scores, idempotent.
   */
  async submit(userContext, sessionId, request, serverNow) {
    if (!userContext || !userContext.codeId) {
      throw EduSpaceError.unauthenticated("Authentication required");
    }
    const session = await this.sessionRepo.getById(sessionId);
    if (!session) {
      throw EduSpaceError.notFound(`Exam session not found: ${sessionId}`);
    }
    if (session.studentCodeId !== userContext.codeId) {
      throw EduSpaceError.forbidden("You do not own this exam session");
    }
    if (session.status === "submitted" || session.status === "grading" || session.status === "graded") {
      const existingSubmission = await this.submissionRepo.getById(sessionId);
      if (existingSubmission) {
        return {
          success: true,
          sessionId: session.id,
          status: session.status,
          submittedAt: session.submittedAt || existingSubmission.submittedAt,
          resultId: session.id,
          isIdempotentReplay: true
        };
      }
      throw EduSpaceError.submissionClosed("Exam session has already been closed");
    }
    if (session.status === "expired") {
      throw EduSpaceError.sessionExpired("Exam submission rejected: time limit exceeded");
    }
    if (session.status !== "in_progress") {
      throw EduSpaceError.submissionClosed(`Cannot submit exam session in '${session.status}' state`);
    }
    const nowStr = this.resolveServerNow(serverNow);
    if (this.engine.timer.isExpired(session.expiresAt, nowStr, 15)) {
      session.status = this.engine.stateMachine.transition(session.status, "expired");
      session.updatedAt = nowStr;
      await this.sessionRepo.updateSession(session);
      throw EduSpaceError.sessionExpired("Exam submission rejected: time limit exceeded");
    }
    const { questions: questionsMap, versions: versionsMap } = await this.resolveQuestionReferences(
      session.examId,
      session.questionVersionReferences
    );
    const { submission } = this.engine.submit(session, request.answers || [], versionsMap, nowStr);
    submission.selectedChoiceQuestionIds = request.selectedChoiceQuestionIds || session.autosaveState?.selectedChoiceQuestionIds;
    await this.submissionRepo.createSubmission(submission);
    await this.sessionRepo.updateSession(session);
    const gradingRecord = this.engine.grade(session, submission, versionsMap, questionsMap);
    await this.submissionRepo.saveGradingRecord(gradingRecord);
    await this.sessionRepo.updateSession(session);
    const hasManualReview = gradingRecord.detailedQuestions.some(
      (q) => q.gradingMethod === "manual" || q.needsManualReview
    );
    const result = this.engine.buildResult(session, submission, gradingRecord, {
      studentNdid: userContext.ndid,
      // RAW string preserved 100%
      studentDisplayName: userContext.displayName,
      isProvisional: hasManualReview,
      classroomId: session.assignmentId || void 0
    });
    await this.resultRepo.createResult(result);
    return {
      success: true,
      sessionId: session.id,
      status: session.status,
      submittedAt: submission.submittedAt,
      resultId: result.id,
      isIdempotentReplay: false
    };
  }
  /**
   * 5. Retrieves Result with strict access control and RAW NDID preservation.
   */
  async getResult(userContext, resultIdOrSessionId) {
    if (!userContext || !userContext.codeId) {
      throw EduSpaceError.unauthenticated("Authentication required");
    }
    let result = await this.resultRepo.getById(resultIdOrSessionId);
    if (!result) {
      result = await this.resultRepo.getBySessionId(resultIdOrSessionId);
    }
    if (!result) {
      throw EduSpaceError.notFound(`Result not found: ${resultIdOrSessionId}`);
    }
    const isOwner2 = userContext.codeId === result.studentCodeId;
    const isTeacherOrAdmin = userContext.role === "admin" || userContext.eduRole === "teacher";
    if (!isOwner2 && !isTeacherOrAdmin) {
      throw EduSpaceError.forbidden("You do not have permission to view this result");
    }
    return result;
  }
  /**
   * 6. Allows authorized teachers/admins to manually grade essay/open-ended questions.
   */
  async manualGrade(reviewerContext, request, serverNow) {
    if (!reviewerContext || !reviewerContext.codeId) {
      throw EduSpaceError.unauthenticated("Authentication required");
    }
    const isPrivileged = reviewerContext.role === "admin" || reviewerContext.eduRole === "teacher";
    if (!isPrivileged) {
      throw EduSpaceError.forbidden("Only teachers and administrators can perform manual grading");
    }
    const gradingRecord = await this.submissionRepo.getGradingRecord(request.sessionId);
    if (!gradingRecord) {
      throw EduSpaceError.notFound(`Grading record not found for session: ${request.sessionId}`);
    }
    const scoreMap = new Map(request.scores.map((s) => [s.questionId, s]));
    for (const detail of gradingRecord.detailedQuestions) {
      const update = scoreMap.get(detail.questionId);
      if (update) {
        if (update.awardedPoints < 0 || update.awardedPoints > detail.maxPoints) {
          throw EduSpaceError.validation(
            `Awarded points ${update.awardedPoints} exceeds max points ${detail.maxPoints} for question ${detail.questionId}`
          );
        }
        detail.awardedPoints = update.awardedPoints;
        detail.isCorrect = update.awardedPoints > 0;
        if (update.feedback) {
          detail.teacherFeedback = update.feedback;
        }
      }
    }
    const newTotal = gradingRecord.detailedQuestions.reduce((acc, q) => acc + q.awardedPoints, 0);
    gradingRecord.totalScore = Math.round(newTotal * 100) / 100;
    gradingRecord.percentage = gradingRecord.maxPossibleScore > 0 ? Math.round(gradingRecord.totalScore / gradingRecord.maxPossibleScore * 1e4) / 100 : 0;
    gradingRecord.gradedByCodeId = reviewerContext.codeId;
    gradingRecord.isFinalized = true;
    gradingRecord.updatedAt = this.resolveServerNow(serverNow);
    await this.submissionRepo.saveGradingRecord(gradingRecord);
    const result = await this.resultRepo.getById(request.sessionId);
    if (result) {
      result.totalScore = gradingRecord.totalScore;
      result.percentage = gradingRecord.percentage;
      result.status = "final";
      result.updatedAt = gradingRecord.updatedAt;
      await this.resultRepo.createResult(result);
    }
    return {
      success: true,
      sessionId: request.sessionId,
      gradedByCodeId: reviewerContext.codeId,
      totalScore: gradingRecord.totalScore,
      isFinalized: true
    };
  }
};

// src/edu/assessment/sessionController.ts
var ExamSessionController = class {
  constructor(service) {
    this.service = service;
  }
  /**
   * Dispatches an HTTP request to the appropriate service method.
   */
  async handleRequest(req, userContext) {
    try {
      if (req.method.toUpperCase() === "OPTIONS") {
        return {
          statusCode: 204,
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type, Authorization"
          },
          body: null
        };
      }
      if (!userContext || !userContext.codeId) {
        throw EduSpaceError.unauthenticated("Authentication token missing or invalid");
      }
      const method = req.method.toUpperCase();
      const path = req.path.split("?")[0].replace(/\/+$/, "");
      if (method === "POST" && path === "/api/v3/exam-sessions") {
        const body = req.body || {};
        if (!body.examId) {
          throw EduSpaceError.validation("Missing required field: examId");
        }
        const response = await this.service.startSession(userContext, body);
        return this.json(201, response);
      }
      const resumeMatch = path.match(/^\/api\/v3\/exam-sessions\/([^/]+)\/resume$/);
      if (method === "GET" && resumeMatch) {
        const sessionId = resumeMatch[1];
        const response = await this.service.resumeSession(userContext, sessionId);
        return this.json(200, response);
      }
      const autosaveMatch = path.match(/^\/api\/v3\/exam-sessions\/([^/]+)\/autosave$/);
      if (method === "POST" && autosaveMatch) {
        const sessionId = autosaveMatch[1];
        const body = req.body || {};
        const response = await this.service.autosave(userContext, sessionId, body);
        return this.json(200, response);
      }
      const submitMatch = path.match(/^\/api\/v3\/exam-sessions\/([^/]+)\/submit$/);
      if (method === "POST" && submitMatch) {
        const sessionId = submitMatch[1];
        const body = req.body || {};
        const response = await this.service.submit(userContext, sessionId, body);
        return this.json(200, response);
      }
      const resultMatch = path.match(/^\/api\/v3\/results\/([^/]+)$/);
      if (method === "GET" && resultMatch) {
        const resultId = resultMatch[1];
        const result = await this.service.getResult(userContext, resultId);
        return this.json(200, { success: true, result });
      }
      if (method === "POST" && path === "/api/v3/grading/manual") {
        const body = req.body || {};
        if (!body.sessionId || !Array.isArray(body.scores)) {
          throw EduSpaceError.validation("Invalid manual grading payload");
        }
        const response = await this.service.manualGrade(userContext, body);
        return this.json(200, response);
      }
      return this.json(404, {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: `Endpoint not found: ${method} ${path}`
        }
      });
    } catch (err) {
      return this.handleError(err);
    }
  }
  json(statusCode, data) {
    return {
      statusCode,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
      },
      body: data
    };
  }
  handleError(err) {
    if (err instanceof EduSpaceError) {
      return this.json(err.httpStatus, err.toResponse());
    }
    return this.json(500, {
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: err?.message || "An internal server error occurred",
        retryAllowed: true
      }
    });
  }
};

// src/edu/backend/sharedQuizMigration.ts
async function migrateLegacyV3ExamsToSharedQuizzes(db, { cursor, pageSize = 5 } = {}) {
  const report = {
    scanned: 0,
    migrated: 0,
    alreadyInSharedBank: 0,
    conflicts: [],
    failed: [],
    nextCursor: null,
    hasMore: false
  };
  const sharedQuizRepo = new FirestoreV2QuizRepository(db);
  let examQuery = db.collection("exams").orderBy("__name__").limit(Math.max(1, Math.min(pageSize, 10)));
  if (cursor) examQuery = examQuery.startAfter(cursor);
  const examSnapshot = await examQuery.get();
  const exams = [];
  examSnapshot.forEach((doc) => exams.push({ id: doc.id, data: doc.data() }));
  report.scanned = exams.length;
  report.nextCursor = exams.length ? exams[exams.length - 1].id : null;
  report.hasMore = exams.length === Math.max(1, Math.min(pageSize, 10));
  for (const { id, data } of exams) {
    try {
      const examId = String(id);
      const quizRef = db.collection("quizzes").doc(examId);
      let existing = await quizRef.get();
      if (!existing?.exists && examId !== examId.toUpperCase()) {
        existing = await db.collection("quizzes").doc(examId.toUpperCase()).get();
      }
      if (existing?.exists) {
        if (existing.id === examId && existing.data()?.eduspaceV3) report.alreadyInSharedBank++;
        else report.conflicts.push(examId);
        continue;
      }
      const exam = { ...data, id: examId };
      const questionIds = /* @__PURE__ */ new Set();
      for (const section of exam.sections || []) {
        for (const reference of section.questions || []) questionIds.add(reference.questionId);
      }
      const questionBundles = await Promise.all(Array.from(questionIds, async (questionId) => {
        const questionSnapshot = await db.collection("questions").doc(questionId).get();
        if (!questionSnapshot?.exists) throw new Error(`Missing question ${questionId}`);
        const question = questionSnapshot.data();
        const reference = (exam.sections || []).flatMap((section) => section.questions || []).find((item) => item.questionId === questionId);
        const versionId = reference?.questionVersionId || question.currentVersionId;
        let versionSnapshot = await db.collection("questions").doc(questionId).collection("versions").doc(versionId).get();
        if (!versionSnapshot?.exists) {
          versionSnapshot = await db.collection("question_versions").doc(versionId).get();
        }
        const version = versionSnapshot?.exists ? versionSnapshot.data() : question.activeVersion;
        if (!version) throw new Error(`Missing version ${versionId} for question ${questionId}`);
        return { question, version };
      }));
      await sharedQuizRepo.saveV3Bundle(exam, questionBundles);
      report.migrated++;
    } catch (error) {
      report.failed.push({ examId: id, reason: error?.message || "Migration failed" });
    }
  }
  return report;
}

// src/edu/backend/assessmentBackend.ts
var ALLOWED_ORIGINS = [
  "https://lcedu-vn.web.app",
  "https://lcedu-vn.firebaseapp.com",
  "http://localhost:3000",
  "http://localhost:5000",
  "http://localhost:5173",
  "http://localhost:5500",
  "http://127.0.0.1:3000",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5500"
];
function setCORSHeaders(req, res) {
  const origin = req.headers?.origin || "";
  if (origin && (ALLOWED_ORIGINS.includes(origin) || origin.startsWith("http://localhost:") || origin.startsWith("http://127.0.0.1:"))) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  } else {
    res.setHeader("Access-Control-Allow-Origin", "https://lcedu-vn.web.app");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Max-Age", "86400");
}
function sendJson(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}
function normalizeCatalogText(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("vi-VN").trim();
}
function normalizeCatalogGrade(value) {
  const raw = String(value ?? "").trim();
  const match = raw.match(/(?:lop|lớp|khoi|khối)?\s*(\d{1,2})/i);
  return match ? match[1] : raw;
}
function normalizeShortDecimalAnswer(value) {
  const raw = String(value ?? "").trim().replace(",", ".").replace(/[^0-9.\-]/g, "");
  const hasMinus = raw.startsWith("-");
  const unsigned = raw.replace(/-/g, "");
  const parts = unsigned.split(".");
  const normalized = `${hasMinus ? "-" : ""}${parts[0] || ""}${parts.length > 1 ? `.${parts.slice(1).join("")}` : ""}`;
  return normalized.slice(0, 4);
}
function isValidShortDecimalAnswer(value) {
  const normalized = normalizeShortDecimalAnswer(value);
  return normalized === String(value ?? "").trim().replace(",", ".") && /^-?(?:\d+|\d*\.\d+)$/.test(normalized);
}
function publicQuizMetadata(doc) {
  const data = doc.data() || {};
  const v3Exam = data.eduspaceV3?.exam || {};
  const legacyData = data.quizData || data;
  const grade = normalizeCatalogGrade(data.grade || data.class || v3Exam.grade || legacyData.grade || legacyData.class || "");
  const duration = Number(data.duration || v3Exam.durationMinutes || legacyData.duration || 45);
  return {
    id: String(data.id || doc.id),
    title: data.title || v3Exam.title || legacyData.title || `\u0110\u1EC1 ${doc.id}`,
    description: data.description || v3Exam.description || legacyData.description || "",
    subject: String(data.subject || v3Exam.subjectId || legacyData.subject || "").trim(),
    grade,
    duration: Number.isFinite(duration) && duration > 0 ? Math.round(duration) : 45,
    visibility: data.visibility || v3Exam.visibility || "public",
    tag: data.tag || legacyData.tag || "",
    isHot: Boolean(data.isHot || legacyData.isHot),
    isComingSoon: Boolean(data.isComingSoon || legacyData.isComingSoon)
  };
}
var publicQuizCatalogCache = null;
async function readPublicQuizCatalog(db, forceRefresh = false) {
  if (!forceRefresh && publicQuizCatalogCache && publicQuizCatalogCache.expiresAt > Date.now()) {
    return publicQuizCatalogCache.quizzes;
  }
  const collectionRef = db.collection("quizzes");
  const metadataFields = [
    "id",
    "title",
    "description",
    "subject",
    "grade",
    "class",
    "duration",
    "visibility",
    "tag",
    "isHot",
    "isComingSoon",
    "eduspaceV3.exam",
    "quizData.title",
    "quizData.description",
    "quizData.subject",
    "quizData.grade",
    "quizData.class",
    "quizData.duration",
    "quizData.tag",
    "quizData.isHot",
    "quizData.isComingSoon"
  ];
  const metadataQuery = typeof collectionRef.select === "function" ? collectionRef.select(...metadataFields) : collectionRef;
  const quizSnapshot = await metadataQuery.limit(5e3).get();
  const quizzes = (quizSnapshot.docs || []).map((doc) => publicQuizMetadata(doc));
  const sorted = quizzes.sort((left, right) => {
    const gradeOrder = Number(left.grade) - Number(right.grade);
    if (Number.isFinite(gradeOrder) && gradeOrder !== 0) return gradeOrder;
    return `${left.title} ${left.id}`.localeCompare(`${right.title} ${right.id}`, "vi");
  });
  publicQuizCatalogCache = { quizzes: sorted, expiresAt: Date.now() + 3e4 };
  return sorted;
}
async function parseRequestBody(req) {
  const method = (req.method || "GET").toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return {};
  }
  if (req.body !== void 0 && req.body !== null) {
    if (typeof req.body === "object") {
      return req.body;
    }
    if (typeof req.body === "string") {
      try {
        return JSON.parse(req.body);
      } catch {
        return {};
      }
    }
    return {};
  }
  if (typeof req.on === "function") {
    if (req.readableEnded || req.complete) {
      return {};
    }
    return new Promise((resolve) => {
      let bodyStr = "";
      const timer = setTimeout(() => {
        resolve({});
      }, 1e3);
      req.on("data", (chunk) => {
        bodyStr += chunk;
      });
      req.on("end", () => {
        clearTimeout(timer);
        try {
          resolve(bodyStr ? JSON.parse(bodyStr) : {});
        } catch {
          resolve({});
        }
      });
      req.on("error", () => {
        clearTimeout(timer);
        resolve({});
      });
    });
  }
  return {};
}
async function authenticateServerRequest(req, db, auth) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw EduSpaceError.unauthenticated("Authorization header missing or malformed");
  }
  const idToken = authHeader.split("Bearer ")[1]?.trim();
  if (!idToken) {
    throw EduSpaceError.unauthenticated("Bearer token empty");
  }
  let codeId = "";
  try {
    const decoded = await auth.verifyIdToken(idToken);
    codeId = decoded.uid;
  } catch (err) {
    if (process.env.NODE_ENV !== "production" && idToken.startsWith("dev_token_")) {
      codeId = idToken.replace("dev_token_", "");
    } else {
      throw EduSpaceError.unauthenticated(`Invalid authentication token: ${err.message}`);
    }
  }
  if (!codeId) {
    throw EduSpaceError.unauthenticated("Failed to resolve CodeID from authenticated token");
  }
  const userDocRef = db.collection("users").doc(codeId);
  const userSnap = await userDocRef.get();
  if (!userSnap || !userSnap.exists) {
    throw EduSpaceError.unauthenticated(`User account '${codeId}' does not exist on the server`);
  }
  const userData = userSnap.data() || {};
  const canonicalNdid = String(userData.ndid || userData.username || codeId);
  const ip = req.headers?.["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket?.remoteAddress || "127.0.0.1";
  const userAgent = req.headers?.["user-agent"] || "";
  return {
    codeId,
    ndid: canonicalNdid,
    // RAW STRING 100%
    role: userData.role === "admin" ? "admin" : "user",
    eduRole: userData.eduRole === "teacher" ? "teacher" : "student",
    adminLevel: userData.adminLevel || "none",
    displayName: userData.displayName || userData.name || `User ${codeId}`,
    clientIp: ip,
    userAgent
  };
}
function createProductionSessionService(db) {
  const cache = new V2QuizBundleCache();
  const v2Reader = new FirestoreV2QuizRepository(db);
  const examRepo = new V2CompatibleExamRepository(new FirestoreExamRepository(db), v2Reader, cache);
  const questionRepo = new V2CompatibleQuestionRepository(new FirestoreQuestionRepository(db), v2Reader, cache);
  return new ExamSessionService({
    examRepo,
    questionRepo,
    sessionRepo: new FirestoreExamSessionRepository(db),
    submissionRepo: new FirestoreSubmissionRepository(db),
    resultRepo: new FirestoreResultRepository(db)
  });
}
async function handleAssessmentApi(req, res, options = {}) {
  setCORSHeaders(req, res);
  const method = (req.method || "GET").toUpperCase();
  if (method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }
  try {
    const rawUrl = req.url || "/";
    const host = req.headers?.host || "localhost";
    const urlObj = new URL(rawUrl, `http://${host}`);
    let pathname = urlObj.pathname.replace(/\/+$/, "");
    const endpointParam = urlObj.searchParams.get("endpoint") || urlObj.searchParams.get("action");
    if (endpointParam && (!pathname.startsWith("/api/v3") || pathname === "/api/v3")) {
      pathname = `/api/v3/${endpointParam.replace(/^\/+/, "")}`;
    }
    if (method === "GET" && (pathname === "/api/v3/health" || pathname === "/api/v3")) {
      sendJson(res, 200, {
        status: "ok",
        service: "eduspace-v3-assessment-backend",
        authority: "server-authoritative",
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
      return;
    }
    if (method === "GET" && pathname === "/api/v3/exam-facets") {
      const db2 = options.db;
      if (!db2) throw EduSpaceError.internal("Backend database is not initialized");
      const quizzes = await readPublicQuizCatalog(db2, urlObj.searchParams.get("refresh") === "1");
      const requestedGrade = normalizeCatalogGrade(urlObj.searchParams.get("grade") || "");
      if (!requestedGrade) {
        const gradeCounts = /* @__PURE__ */ new Map();
        quizzes.forEach((quiz) => {
          if (!quiz.grade) return;
          gradeCounts.set(quiz.grade, (gradeCounts.get(quiz.grade) || 0) + 1);
        });
        const grades = [...gradeCounts.entries()].sort(([left], [right]) => Number(left) - Number(right) || left.localeCompare(right, "vi")).map(([value, count]) => ({ value, label: /^\d+$/.test(value) ? `L\u1EDBp ${value}` : value, count }));
        sendJson(res, 200, { success: true, grades, total: quizzes.length });
        return;
      }
      const subjectCounts = /* @__PURE__ */ new Map();
      quizzes.filter((quiz) => normalizeCatalogGrade(quiz.grade) === requestedGrade).forEach((quiz) => {
        if (!quiz.subject) return;
        subjectCounts.set(quiz.subject, (subjectCounts.get(quiz.subject) || 0) + 1);
      });
      const subjects = [...subjectCounts.entries()].sort(([left], [right]) => left.localeCompare(right, "vi")).map(([value, count]) => ({ value, label: value, count }));
      sendJson(res, 200, { success: true, grade: requestedGrade, subjects });
      return;
    }
    if (method === "GET" && pathname === "/api/v3/exams") {
      const db2 = options.db;
      if (!db2) throw EduSpaceError.internal("Backend database is not initialized");
      const grade = normalizeCatalogGrade(urlObj.searchParams.get("grade") || "");
      const subject = String(urlObj.searchParams.get("subject") || "").trim();
      const queryText = normalizeCatalogText(urlObj.searchParams.get("q") || urlObj.searchParams.get("query") || "");
      const requestedLimit = Number(urlObj.searchParams.get("limit") || 12);
      const limit = Math.max(1, Math.min(Number.isFinite(requestedLimit) ? Math.floor(requestedLimit) : 12, 24));
      const requestedCursor = Number(urlObj.searchParams.get("cursor") || 0);
      const offset = Math.max(0, Number.isFinite(requestedCursor) ? Math.floor(requestedCursor) : 0);
      const catalog = await readPublicQuizCatalog(db2, urlObj.searchParams.get("refresh") === "1");
      const quizzes = catalog.filter((quiz) => {
        const matchesGrade = !grade || normalizeCatalogGrade(quiz.grade) === grade;
        const matchesSubject = !subject || normalizeCatalogText(quiz.subject) === normalizeCatalogText(subject);
        const searchable = normalizeCatalogText([quiz.id, quiz.title, quiz.description, quiz.subject, quiz.grade].join(" "));
        return matchesGrade && matchesSubject && (!queryText || searchable.includes(queryText));
      });
      const page = quizzes.slice(offset, offset + limit);
      const nextOffset = offset + page.length;
      sendJson(res, 200, {
        success: true,
        quizzes: page,
        total: quizzes.length,
        nextCursor: nextOffset < quizzes.length ? String(nextOffset) : null
      });
      return;
    }
    const db = options.db;
    const auth = options.auth;
    if (!db || !auth) {
      throw EduSpaceError.internal("Backend infrastructure not initialized: db or auth missing");
    }
    const userContext = await authenticateServerRequest(req, db, auth);
    const service = options.service || (options.examRepo && options.sessionRepo ? new ExamSessionService({
      examRepo: options.examRepo,
      questionRepo: options.questionRepo,
      sessionRepo: options.sessionRepo,
      submissionRepo: options.submissionRepo,
      resultRepo: options.resultRepo
    }) : createProductionSessionService(db));
    const body = await parseRequestBody(req);
    if (method === "POST" && pathname === "/api/v3/admin/migrate-shared-quizzes") {
      if (userContext.role !== "admin" && userContext.codeId !== "0000" && userContext.adminLevel !== "owner") {
        throw EduSpaceError.forbidden("Only administrators can migrate the shared quiz bank");
      }
      const report = await migrateLegacyV3ExamsToSharedQuizzes(db, {
        cursor: body.cursor,
        pageSize: body.pageSize
      });
      sendJson(res, 200, { success: true, report });
      return;
    }
    const adminQuizDeleteMatch = pathname.match(/^\/api\/v3\/admin\/quizzes\/([^/]+)$/);
    if (method === "DELETE" && adminQuizDeleteMatch) {
      if (userContext.role !== "admin" && userContext.codeId !== "0000" && userContext.adminLevel !== "owner") {
        throw EduSpaceError.forbidden("Only administrators can delete shared quizzes");
      }
      const quizId = decodeURIComponent(adminQuizDeleteMatch[1]);
      const quizRef = db.collection("quizzes").doc(quizId);
      const quizSnapshot = await quizRef.get();
      if (!quizSnapshot?.exists) throw EduSpaceError.notFound(`Quiz not found: ${quizId}`);
      if (typeof db.recursiveDelete === "function") {
        await db.recursiveDelete(quizRef);
      } else {
        const questionSnapshot = await quizRef.collection("questionBank").get();
        for (const questionDoc of questionSnapshot.docs || []) {
          const versionSnapshot = await questionDoc.ref.collection("versions").get();
          for (const versionDoc of versionSnapshot.docs || []) await versionDoc.ref.delete();
          await questionDoc.ref.delete();
        }
        await quizRef.delete();
      }
      sendJson(res, 200, { success: true, quizId });
      return;
    }
    if (method === "POST" && pathname === "/api/v3/exam-sessions") {
      if (!body.examId) {
        throw EduSpaceError.validation("Missing required field: examId");
      }
      const result = await service.startSession(userContext, body);
      sendJson(res, 201, result);
      return;
    }
    const resumeMatch = pathname.match(/^\/api\/v3\/exam-sessions\/([^/]+)\/resume$/);
    if (method === "GET" && resumeMatch) {
      const sessionId = resumeMatch[1];
      const result = await service.resumeSession(userContext, sessionId);
      sendJson(res, 200, result);
      return;
    }
    const autosaveMatch = pathname.match(/^\/api\/v3\/exam-sessions\/([^/]+)\/autosave$/);
    if (method === "POST" && autosaveMatch) {
      const sessionId = autosaveMatch[1];
      const result = await service.autosave(userContext, sessionId, body);
      sendJson(res, 200, result);
      return;
    }
    const submitMatch = pathname.match(/^\/api\/v3\/exam-sessions\/([^/]+)\/submit$/);
    if (method === "POST" && submitMatch) {
      const sessionId = submitMatch[1];
      const result = await service.submit(userContext, sessionId, body);
      sendJson(res, 200, result);
      return;
    }
    const resultMatch = pathname.match(/^\/api\/v3\/results\/([^/]+)$/);
    if (method === "GET" && resultMatch) {
      const resultId = resultMatch[1];
      const result = await service.getResult(userContext, resultId);
      sendJson(res, 200, { success: true, result });
      return;
    }
    if (method === "POST" && pathname === "/api/v3/grading/manual") {
      if (!body.sessionId || !Array.isArray(body.scores)) {
        throw EduSpaceError.validation("Invalid manual grading payload");
      }
      const result = await service.manualGrade(userContext, body);
      sendJson(res, 200, result);
      return;
    }
    const authorCache = new V2QuizBundleCache();
    const sharedQuizRepo = options.quizRepo || new FirestoreV2QuizRepository(db);
    const authorExamRepo = options.examRepo || new V2CompatibleExamRepository(
      new FirestoreExamRepository(db),
      sharedQuizRepo,
      authorCache
    );
    const authorQuestionRepo = options.questionRepo || new V2CompatibleQuestionRepository(
      new FirestoreQuestionRepository(db),
      sharedQuizRepo,
      authorCache
    );
    if (method === "POST" && pathname === "/api/v3/author/exams") {
      const isTeacherOrAdmin = userContext.role === "admin" || userContext.eduRole === "teacher" || userContext.codeId === "0000";
      if (!isTeacherOrAdmin) {
        throw EduSpaceError.forbidden("Only teachers or administrators can author exams");
      }
      const examData = body.exam || body;
      if (!examData || !examData.title?.trim()) {
        throw EduSpaceError.validation("Exam title is required");
      }
      const examId = examData.id || `exam_${Date.now()}_${Math.floor(Math.random() * 1e4).toString(36)}`;
      const nowStr = (/* @__PURE__ */ new Date()).toISOString();
      const questionBundles = [];
      if (Array.isArray(body.questions)) {
        for (const q of body.questions) {
          if (!q.id) continue;
          if (q.type === "short_answer") {
            const answer = q.gradingPayload?.acceptableAnswers?.[0];
            if (!isValidShortDecimalAnswer(answer)) {
              throw EduSpaceError.validation(
                `Question '${q.id}' short-answer key must be a decimal number of at most 4 characters`
              );
            }
            q.gradingPayload = {
              ...q.gradingPayload,
              acceptableAnswers: [normalizeShortDecimalAnswer(answer)],
              caseSensitive: false,
              trimWhitespace: true
            };
          }
          const versionId = q.currentVersionId || `${q.id}_v1`;
          const versionData = q.activeVersion || {
            id: versionId,
            schemaVersion: 1,
            questionId: q.id,
            versionNumber: 1,
            content: {
              prompt: q.prompt || "",
              mediaAssets: q.mediaAssets,
              blocks: q.blocks,
              sourceSetId: q.sourceSetId,
              groupId: q.groupId,
              parts: q.parts,
              payload: q.contentPayload || {}
            },
            gradingConfig: {
              payload: q.gradingPayload || {},
              explanation: q.explanation,
              rubricGuide: q.rubricGuide
            },
            createdByCodeId: userContext.codeId,
            createdAt: nowStr
          };
          const questionEntity = {
            id: q.id,
            schemaVersion: 1,
            authorCodeId: userContext.codeId,
            type: q.type || "single_choice",
            subjectId: examData.subjectId || "general",
            grade: examData.grade || 10,
            learningObjectiveIds: q.learningObjectiveIds || [],
            cognitiveLevel: q.cognitiveLevel || "recognition",
            difficultyScore: q.difficultyScore || 1,
            tags: q.tags || [],
            currentVersionId: versionId,
            currentVersionNumber: 1,
            status: "draft",
            createdAt: nowStr,
            updatedAt: nowStr
          };
          questionBundles.push({ question: questionEntity, version: versionData });
        }
      }
      const canonicalExam = {
        id: examId,
        schemaVersion: 1,
        title: examData.title.trim(),
        description: examData.description || "",
        subjectId: examData.subjectId || "general",
        grade: examData.grade || 10,
        examType: examData.examType || "custom",
        visibility: examData.visibility || "classroom",
        moderationStatus: examData.moderationStatus || "draft",
        status: examData.status || "active",
        durationMinutes: Number(examData.durationMinutes) || 45,
        totalPoints: Number(examData.totalPoints) || 10,
        passPoints: Number(examData.passPoints) || 5,
        mode: examData.mode || "full",
        sections: examData.sections || [],
        sourceSets: examData.sourceSets || [],
        questionGroups: examData.questionGroups || [],
        choiceGroups: examData.choiceGroups || [],
        questionPools: examData.questionPools || [],
        blueprint: examData.blueprint,
        policy: examData.policy || {
          allowReviewAfterSubmit: true,
          shuffleQuestions: false,
          shuffleOptions: false,
          maxAttempts: 1,
          showExplanationsImmediately: false,
          requireContinuousFocus: false,
          allowRetake: false
        },
        creatorCodeId: userContext.codeId,
        createdAt: examData.createdAt || nowStr,
        updatedAt: nowStr
      };
      if (!options.quizRepo && options.examRepo && questionBundles.length === 0) {
        await authorExamRepo.create(canonicalExam);
      } else {
        if (!sharedQuizRepo.saveV3Bundle) {
          throw EduSpaceError.internal("The shared quiz repository cannot save V3 exam bundles");
        }
        await sharedQuizRepo.saveV3Bundle(canonicalExam, questionBundles);
      }
      sendJson(res, 200, {
        success: true,
        examId,
        message: "\u0110\u1EC1 thi \u0111\xE3 \u0111\u01B0\u1EE3c l\u01B0u th\xE0nh c\xF4ng"
      });
      return;
    }
    const authorExamMatch = pathname.match(/^\/api\/v3\/author\/exams\/([^/]+)$/);
    if (method === "GET" && authorExamMatch) {
      const examId = authorExamMatch[1];
      const exam = await authorExamRepo.getById(examId);
      if (!exam) {
        throw EduSpaceError.notFound(`Exam not found: ${examId}`);
      }
      const canManageExam = userContext.role === "admin" || userContext.eduRole === "teacher" || userContext.adminLevel === "owner" || userContext.codeId === "0000" || userContext.codeId === exam.creatorCodeId;
      if (!canManageExam) throw EduSpaceError.forbidden("Only the exam author or an administrator can view answer keys");
      const questionsWithVersions = [];
      for (const section of exam.sections || []) {
        for (const qRef of section.questions || []) {
          const q = await authorQuestionRepo.getById(qRef.questionId);
          const v = await authorQuestionRepo.getVersion(qRef.questionId, qRef.questionVersionId);
          if (q && v) {
            questionsWithVersions.push({
              ...q,
              activeVersion: v,
              allocatedPoints: qRef.allocatedPoints,
              sectionId: section.id,
              choiceGroupId: qRef.choiceGroupId
            });
          }
        }
      }
      sendJson(res, 200, {
        success: true,
        exam,
        questions: questionsWithVersions
      });
      return;
    }
    if (method === "POST" && (pathname === "/api/v3/author/validate" || pathname.startsWith("/api/v3/author/exams/"))) {
      const examToValidate = body.exam || body;
      const issues = [];
      const warnings = [];
      if (!examToValidate || typeof examToValidate !== "object") {
        throw EduSpaceError.validation("Exam object missing");
      }
      let totalAllocated = 0;
      let questionCount = 0;
      const sections = Array.isArray(examToValidate.sections) ? examToValidate.sections : [];
      for (const sec of sections) {
        const questions = Array.isArray(sec.questions) ? sec.questions : [];
        questionCount += questions.length;
        for (const q of questions) {
          totalAllocated += Number(q.allocatedPoints || 0);
        }
      }
      const blueprintSections = examToValidate.mode === "structured" && Array.isArray(examToValidate.blueprint?.sections) ? examToValidate.blueprint.sections : [];
      const hasBlueprintSubset = blueprintSections.some((blueprintSection) => {
        const sourceSection = sections.find((section) => section.id === blueprintSection.id);
        return sourceSection && Number(blueprintSection.questionSelection?.count) < (sourceSection.questions || []).length;
      });
      if (hasBlueprintSubset) {
        questionCount = blueprintSections.reduce(
          (sum, blueprintSection) => sum + Math.max(0, Number(blueprintSection.questionSelection?.count) || 0),
          0
        );
        totalAllocated = blueprintSections.reduce(
          (sum, blueprintSection) => sum + Math.max(0, Number(blueprintSection.totalPoints) || 0),
          0
        );
        warnings.push("\u0110ang ki\u1EC3m tra \u0111i\u1EC3m c\u1EE7a t\u1EADp c\xE2u h\u1ECFi \u0111\u01B0\u1EE3c ma tr\u1EADn ch\u1ECDn, kh\xF4ng ph\u1EA3i to\xE0n b\u1ED9 kho c\xE2u h\u1ECFi.");
      }
      const totalTarget = Number(examToValidate.totalPoints || 10);
      const choiceGroups = [
        ...Array.isArray(examToValidate.choiceGroups) ? examToValidate.choiceGroups : [],
        ...sections.flatMap((s) => Array.isArray(s.choiceGroups) ? s.choiceGroups : [])
      ];
      if (choiceGroups.length === 0 && Math.abs(totalAllocated - totalTarget) > 0.01) {
        issues.push(`T\u1ED5ng \u0111i\u1EC3m c\xE1c c\xE2u h\u1ECFi (${totalAllocated.toFixed(2)}) ch\u01B0a kh\u1EDBp v\u1EDBi \u0111i\u1EC3m t\u1ED1i \u0111a c\u1EE7a \u0111\u1EC1 (${totalTarget.toFixed(2)})`);
      }
      sendJson(res, 200, {
        success: true,
        valid: issues.length === 0,
        errors: issues,
        warnings,
        summary: {
          totalQuestions: questionCount,
          totalPoints: totalTarget,
          allocatedPoints: totalAllocated,
          choiceGroupsCount: choiceGroups.length,
          sourceSetsCount: (examToValidate.sourceSets || []).length
        }
      });
      return;
    }
    if (method === "POST" && pathname === "/api/v3/author/ai-assist") {
      const isTeacherOrAdmin = userContext.role === "admin" || userContext.eduRole === "teacher" || userContext.codeId === "0000";
      if (!isTeacherOrAdmin) {
        throw EduSpaceError.forbidden("Only teachers can access AI authoring assistance");
      }
      const { task, subjectId, grade, topic, cognitiveLevel, prompt: userPrompt } = body;
      const draftResult = {
        task: task || "generate_questions",
        subjectId: subjectId || "toan",
        grade: grade || 10,
        topic: topic || "H\xE0m s\u1ED1 v\xE0 \u0111\u1ED3 th\u1ECB",
        cognitiveLevel: cognitiveLevel || "comprehension",
        suggestions: [
          {
            prompt: `[B\u1EA3n th\u1EA3o do AI g\u1EE3i \xFD cho gi\xE1o vi\xEAn] V\u1EC1 ch\u1EE7 \u0111\u1EC1: ${topic || "Ki\u1EBFn th\u1EE9c chung"} - C\u1EA5p \u0111\u1ED9: ${cognitiveLevel || "Th\xF4ng hi\u1EC3u"}`,
            type: "single_choice",
            options: [
              { id: "opt_a", text: "Ph\u01B0\u01A1ng \xE1n A (G\u1EE3i \xFD)" },
              { id: "opt_b", text: "Ph\u01B0\u01A1ng \xE1n B (G\u1EE3i \xFD \u0111\xFAng)" },
              { id: "opt_c", text: "Ph\u01B0\u01A1ng \xE1n C (G\u1EE3i \xFD g\xE2y nhi\u1EC5u)" },
              { id: "opt_d", text: "Ph\u01B0\u01A1ng \xE1n D (G\u1EE3i \xFD g\xE2y nhi\u1EC5u)" }
            ],
            correctOptionId: "opt_b",
            explanation: "Gi\u1EA3i th\xEDch chi ti\u1EBFt c\xE1c b\u01B0\u1EDBc gi\u1EA3i theo ch\u01B0\u01A1ng tr\xECnh GDPT 2018.",
            note: "Gi\xE1o vi\xEAn vui l\xF2ng ki\u1EC3m tra v\xE0 duy\u1EC7t l\u1EA1i n\u1ED9i dung tr\u01B0\u1EDBc khi xu\u1EA5t b\u1EA3n."
          }
        ]
      };
      sendJson(res, 200, {
        success: true,
        aiGeneratedDraft: draftResult,
        disclaimer: "B\u1EA3n th\u1EA3o do AI h\u1ED7 tr\u1EE3. Quy\u1EC1n th\u1EA9m \u0111\u1ECBnh v\xE0 c\xF4ng nh\u1EADn cu\u1ED1i c\xF9ng thu\u1ED9c v\u1EC1 gi\xE1o vi\xEAn."
      });
      return;
    }
    sendJson(res, 404, {
      success: false,
      error: {
        code: "NOT_FOUND",
        message: `Endpoint not found: ${method} ${pathname}`,
        retryAllowed: false
      }
    });
  } catch (err) {
    if (err instanceof EduSpaceError) {
      sendJson(res, err.httpStatus, err.toResponse());
      return;
    }
    sendJson(res, 500, {
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: err?.message || "Internal server error occurred",
        retryAllowed: true
      }
    });
  }
}
export {
  ADMIN_LEVELS,
  ASSIGNMENT_STATUSES,
  CLASSROOM_ROLES,
  COGNITIVE_LEVELS,
  EDU_ROLES,
  ERROR_CODES,
  EXAM_TYPES,
  EXAM_VISIBILITIES,
  EduSpaceApiClient,
  EduSpaceError,
  ExamEngine,
  ExamPlanner,
  ExamSessionController,
  ExamSessionService,
  ExamValidator,
  FirestoreExamRepository,
  FirestoreExamSessionRepository,
  FirestoreQuestionRepository,
  FirestoreResultRepository,
  FirestoreSubmissionRepository,
  FirestoreV2QuizRepository,
  GRADING_CAPABILITIES,
  GRADING_METHODS,
  GradingEngine,
  GradingRegistry,
  MODERATION_STATUSES,
  MemoryAssignmentRepository,
  MemoryClassroomRepository,
  MemoryExamBlueprintRepository,
  MemoryExamRepository,
  MemoryExamSessionRepository,
  MemoryQuestionBankRepository,
  MemoryQuestionRepository,
  MemoryResultRepository,
  MemorySubjectRepository,
  MemorySubmissionRepository,
  QUESTION_TYPES,
  QuestionRegistry,
  QuestionValidator,
  ResultBuilder,
  SCHEMA_VERSION_CANONICAL,
  SCHEMA_VERSION_LEGACY,
  SESSION_STATUSES,
  ServerTimer,
  SessionStateMachine,
  SubmissionValidator,
  USER_ROLES,
  V2CompatibleExamRepository,
  V2CompatibleQuestionRepository,
  V2QuizBundleCache,
  adaptLegacyV2Attempt,
  adaptLegacyV2Classroom,
  adaptLegacyV2ClassroomBundle,
  adaptLegacyV2ClassroomMembers,
  adaptLegacyV2Question,
  adaptLegacyV2Quiz,
  adaptLegacyV2QuizBundle,
  authenticateServerRequest,
  canEditClassroom,
  canEditExam,
  canManageClassrooms,
  canModeratePublicContent,
  createDeterministicRng,
  createInMemoryRepositories,
  createProductionSessionService,
  defaultExamEngine,
  defaultExamPlanner,
  defaultExamValidator,
  defaultGradingEngine,
  defaultGradingRegistry,
  defaultQuestionRegistry,
  defaultQuestionValidator,
  defaultResultBuilder,
  defaultServerTimer,
  defaultSessionStateMachine,
  defaultSubmissionValidator,
  deterministicShuffle,
  essayPlugin,
  fillBlankPlugin,
  getSchemaVersion,
  handleAssessmentApi,
  hashSeed,
  isAdmin,
  isCanonicalSchema,
  isLegacySchema,
  isOwner,
  isStudent,
  isTeacher,
  mapLegacyQuestionType,
  matchingPlugin,
  multiPartPlugin,
  multipleChoicePlugin,
  normalizeAssignment,
  normalizeClassroom,
  normalizeExam,
  normalizeQuestion,
  normalizeResult,
  numericPlugin,
  orderingPlugin,
  sanitizeExecutionPlan,
  sanitizePlanQuestion,
  shortAnswerPlugin,
  singleChoicePlugin,
  trueFalsePlugin
};

/**
 * Analytics Module - Types & Interfaces
 * Designed for Plug-and-Play cross-project reuse and STEM research analytics.
 */

export interface AnalyticsConfig {
  enabled: boolean;
  disableReportPanel?: boolean;
  disableOnStaging?: boolean;
  posthog: {
    apiKey: string;
    apiHost: string;
    disableSessionRecording: boolean;
  };
  mixpanel: {
    token: string;
  };
  clarity: {
    projectId: string;
  };
  debug: boolean;
}

export interface UserIdentifyData {
  userId: string;
  email?: string;
  name?: string;
  role?: string;
  [key: string]: unknown;
}

export interface TrackEventOptions {
  category?: string;
  action?: string;
  label?: string;
  value?: number;
  rapid_repeat?: boolean;
  [key: string]: unknown;
}

export interface TaskTimerData {
  taskName: string;
  startTime: number;
  totalInactiveTime: number;
  lastHiddenTime: number | null;
  props?: Record<string, unknown>;
}

export interface LocalMetricRecord {
  id: string;
  sessionId: string;
  userId?: string;
  userLcid?: string;
  userRole?: string;
  timestamp: string;
  env: 'local' | 'staging' | 'production' | 'unknown';
  type: 'event' | 'task_duration' | 'pageview' | 'error' | 'interaction';
  name: string;
  category?: string;
  durationSeconds?: number;
  properties?: Record<string, unknown>;
  path: string;
  isMobile: boolean;
  viewportWidth: number;
  rapidRepeat?: boolean;
}

export interface TaskDurationStats {
  startedCount: number;
  completedCount: number;
  completionRatePercent: number;
  avgSeconds: number;
  medianSeconds: number;
  minSeconds: number;
  maxSeconds: number;
  totalSeconds: number;
}

export interface FeatureAdoptionItem {
  key: string;
  count: number;
  label: string;
  category: string;
  percentage: number;
}

export interface StemUserParticipant {
  userId: string;
  userLcid: string;
  displayName?: string;
  userRole?: string;
  interactionCount: number;
  lastActiveTime: string;
  completedTasksCount: number;
  sessionCount: number;
}

export interface StemMetricsSummary {
  totalSessionDurationSeconds: number;
  activeSessionDurationSeconds: number;
  totalEvents: number;
  totalInteractions: number;
  rapidRepeatCount: number;
  featureUsageCount: Record<string, number>;
  featureAdoptionList: FeatureAdoptionItem[];
  taskDurationStats: Record<string, TaskDurationStats>;
  recentRecords: LocalMetricRecord[];
  participants: StemUserParticipant[];
}

export interface ProviderConnectionStatus {
  posthog: 'active' | 'queued' | 'off';
  mixpanel: 'active' | 'queued' | 'off';
  clarity: 'active' | 'queued' | 'off';
  localStore: 'active' | 'off';
}

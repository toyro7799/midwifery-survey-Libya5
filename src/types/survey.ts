export type ModuleType = 'C1' | 'C2';

export type SectionId = 'A' | 'B' | 'C' | 'D';

export type QuestionKind = 'single' | 'a8_pair' | 'likert' | 'barriers_3' | 'textarea';

export interface QuestionOption {
  value: number;
  label: string;
}

export interface QuestionDef {
  id: string;
  code: string;
  section: SectionId;
  axis?: 'B1' | 'B2' | 'B3' | 'C1' | 'C2';
  kind: QuestionKind;
  prompt: string;
  options?: QuestionOption[];
  explanation?: string;
  isNegative?: boolean;
  optional?: boolean;
  requiredForRoles?: number[];
  minLength?: number;
  maxLength?: number;
  moduleOnly?: ModuleType;
}

export interface SurveyAnswers {
  a1_role?: number;
  a2_gender?: number;
  a2_age?: number;
  a3_qualification?: number;
  a4_experience?: number;
  a5_workplace?: number;
  a6_region?: number;
  a7_wcc_training?: number;
  a8_participant_code?: string;
  a8_institution_type?: string;

  b1_1?: number;
  b1_2?: number;
  b1_3?: number;
  b1_4?: number;
  b1_5?: number;
  b2_1?: number;
  b2_2?: number;
  b2_3?: number;
  b2_4?: number;
  b3_1?: number;
  b3_2?: number;
  b3_3?: number;
  b3_4?: number;
  b3_5?: number;

  c1_1?: number;
  c1_2?: number;
  c1_3?: number;
  c1_4?: number;
  c1_5?: number;

  c2_1?: number;
  c2_2?: number;
  c2_3?: number;
  c2_4?: number;
  c2_5?: number;

  d1_barriers?: [string, string, string];
  d2_relationship?: string;
  d3_reforms?: string;
  d4_pilot_unit?: string;
}

export interface SurveyDraft {
  uid: string;
  consentAccepted: boolean;
  consentAtIso: string | null;
  startedAtMs: number;
  currentStepIndex: number;
  answers: SurveyAnswers;
  updatedAtMs: number;
}

export interface SurveyResponseDoc {
  uid: string;
  seq?: number;
  submitted_at: Date;
  consentAt: Date;
  consentVersion: string;
  duration_min: number;
  module: ModuleType;
  appVersion: string;
  a1_role: number;
  a2_gender: number;
  a2_age: number;
  a3_qualification: number;
  a4_experience: number;
  a5_workplace: number;
  a6_region: number;
  a7_wcc_training: number;
  a8_participant_code?: string;
  a8_institution_type?: string;
  b1_1: number;
  b1_2: number;
  b1_3: number;
  b1_4: number;
  b1_5: number;
  b2_1: number;
  b2_2: number;
  b2_3: number;
  b2_4: number;
  b3_1: number;
  b3_2: number;
  b3_3: number;
  b3_4: number;
  b3_5: number;
  c1_1?: number;
  c1_2?: number;
  c1_3?: number;
  c1_4?: number;
  c1_5?: number;
  c2_1?: number;
  c2_2?: number;
  c2_3?: number;
  c2_4?: number;
  c2_5?: number;
  d1_barriers?: string[];
  d2_relationship?: string;
  d3_reforms?: string;
  d4_pilot_unit?: string;
  emailMasked?: string;
}

import type { Dict } from '../i18n';
import type { MyOpportunity } from './types';

type KindKey = 'kindHackathon' | 'kindJob' | 'kindInternship' | 'kindSummerSchool' | 'kindFellowship' | 'kindConference' | 'kindCourse' | 'kindCredits' | 'kindOther' | 'kindProduct';

const KIND_KEY: Record<MyOpportunity['kind'], KindKey> = {
  hackathon: 'kindHackathon', job: 'kindJob', internship: 'kindInternship', summer_school: 'kindSummerSchool',
  fellowship: 'kindFellowship', conference: 'kindConference', course: 'kindCourse', credits: 'kindCredits', other: 'kindOther', product: 'kindProduct',
};

export const kindLabel = (kind: MyOpportunity['kind'], t: Dict): string => t[KIND_KEY[kind]];

const VERDICT_KEY = { yes: 'verdictYes', maybe: 'verdictMaybe', no: 'verdictNo' } as const;

export const verdictLabel = (verdict: MyOpportunity['verdict'], t: Dict): string => t[VERDICT_KEY[verdict ?? 'maybe']];

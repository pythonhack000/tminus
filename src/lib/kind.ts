import type { MyOpportunity } from './types';

export const KIND_LABEL: Record<MyOpportunity['kind'], string> = {
  hackathon: 'Hackathon', job: 'Job', internship: 'Internship', summer_school: 'Summer school',
  fellowship: 'Fellowship', conference: 'Conference', course: 'Course', other: 'Opportunity', product: 'Product',
};

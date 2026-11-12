import { useState } from 'react';
import type { Course, CourseSection } from '../../../types/course';
import { getAllCourses } from '../../../data/coursesData';
import { DEMO_TRANSCRIPTS } from '../../../services/transcriptService';
import { FullStudyPlanView } from '../../FullStudyPlanView';
import './_group.css';

const currentCourses = getAllCourses();
const currentTranscript = DEMO_TRANSCRIPTS['441019283'];

export function Current() {
  const [planId, setPlanId] = useState('ai-v2');
  const [route, setRoute] = useState<'standard' | 'coop'>('standard');

  return (
    <div className="min-h-screen h-screen flex flex-col">
      <FullStudyPlanView
        planId={planId}
        onSelectPlan={setPlanId}
        route={route}
        onSelectRoute={setRoute}
        courses={currentCourses}
        enrolledSections={[]}
        transcript={currentTranscript}
        onSelectSection={(_section: CourseSection, _course: Course) => undefined}
        onDropSection={(_crn: string) => undefined}
        onOpenTranscript={() => undefined}
      />
    </div>
  );
}

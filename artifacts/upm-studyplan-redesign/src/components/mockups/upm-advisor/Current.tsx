import './_group.css';
import { AiAdvisorDrawer } from '../../AiAdvisorDrawer';
import { DEMO_TRANSCRIPTS } from '../../../services/transcriptService';

const transcript = DEMO_TRANSCRIPTS['441000001'];

export function Current() {
  return (
    <div className="advisor-current-preview" dir="rtl">
      <AiAdvisorDrawer
        isOpen
        onClose={() => {}}
        transcript={transcript}
        department="AI"
      />
    </div>
  );
}

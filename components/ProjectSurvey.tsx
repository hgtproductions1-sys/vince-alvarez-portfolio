'use client';

import { AppWindow, ArrowLeft, ArrowRight, ArrowUpRight, Blocks, Check, ChevronDown, CircleEllipsis, Copy, Layers, Loader2, Plus, Radar, Send, Settings2, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from 'react';
import { conceptLabel, conceptLabels, portfolio, serviceChoices } from '@/lib/content';
import { WORK_REFERENCE_EVENT, workDetails } from '@/lib/work-catalog';
import { INQUIRY_SERVICE_EVENT } from './InquiryForm';
import { ManilaClock } from './ManilaClock';

type Step = 1 | 2 | 3;
type Service = (typeof serviceChoices)[number];

const serviceDetails = {
  'A new website': { Icon: AppWindow, hint: 'Launch a custom site with design, motion and interactive 3D.', cadence: '2–4 weeks' },
  'A website redesign': { Icon: Layers, hint: 'Refresh the design, speed and mobile experience.', cadence: '2–3 weeks' },
  'Editable website / CMS': { Icon: Blocks, hint: 'Update pages in-house with WordPress or a headless CMS.', cadence: '2–4 weeks' },
  'SEO': { Icon: Radar, hint: 'Improve search visibility, structure and page speed.', cadence: '1–2 weeks' },
  'WordPress support': { Icon: Settings2, hint: 'Keep the site current with fixes, updates and quality checks.', cadence: 'Ongoing or by sprint' },
  'Content & graphics': { Icon: Sparkles, hint: 'Get copy, visual assets or motion for your site.', cadence: '1–2 weeks' },
  'Something else': { Icon: CircleEllipsis, hint: 'Explore a web app, prototype or custom project.', cadence: 'Custom scope' },
} satisfies Record<Service, { Icon: typeof AppWindow; hint: string; cadence: string }>;

const stages = [
  { id: 1, label: 'Service', question: 'What can I help with?' },
  { id: 2, label: 'Scope & timeline', question: 'Timeline & project fit' },
  { id: 3, label: 'Launch brief', question: 'Tell me about your project' },
] as const;

const launchWindows = ['ASAP (1–2 weeks)', 'Standard (2–4 weeks)', 'Flagship (1–2 months)', 'Flexible / Exploring'];
const readinessChoices = ['Still exploring', 'I have content or a brief', 'I have an existing website', 'I’m not sure yet'];
const features = ['Motion & interactive 3D', 'Editable CMS', 'SEO & speed tuning', 'Ongoing maintenance', 'Copy / content help'];
const budgets = ['< $1,000', '$1,000–$2,500', '$2,500–$5,000', '$5,000+', 'Help me estimate'];
const starterPrompts = [
  { label: 'Need a faster site', text: 'I want the site to load faster, especially on mobile. Success would look like ' },
  { label: 'Launching a new brand', text: 'I’m launching a new brand. The first thing visitors should be able to do is ' },
  { label: 'Want interactive 3D', text: 'I’d like to use interactive 3D to help visitors understand ' },
];

const referenceTitles = Object.fromEntries(
  portfolio.projects.filter(project => project.kind === 'concept').map(project => [project.slug, workDetails(project).title]),
);

const initialAnswers = {
  service: '' as Service | '', timing: '', readiness: '', features: [] as string[], budget: '', reference: '',
  name: '', email: '', website: '', message: '',
};

function isService(value: unknown): value is Service {
  return serviceChoices.some(option => option === value);
}

function PickOne({ name, legend, options, value, onChange, required = false }: {
  name: string;
  legend: string;
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return <fieldset className="interview-fieldset">
    <legend>{legend}</legend>
    <div className="interview-chips">
      {options.map(option => <label className="interview-chip" key={option}>
        <input type="radio" name={name} value={option} checked={value === option} required={required} onChange={() => onChange(option)} />
        <span>{option}</span>
      </label>)}
    </div>
  </fieldset>;
}

export function ProjectSurvey() {
  const [step, setStep] = useState<Step>(1);
  const [answers, setAnswers] = useState(initialAnswers);
  const [ready, setReady] = useState(false);
  const [review, setReview] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [companyFax, setCompanyFax] = useState('');
  const [status, setStatus] = useState('');
  const [showCopyField, setShowCopyField] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const messageField = useRef<HTMLTextAreaElement>(null);
  const copyField = useRef<HTMLTextAreaElement>(null);
  const focusHeading = useRef(false);

  useEffect(() => {
    let appliedSearch: string | undefined;
    function applyQuery() {
      if (appliedSearch === location.search) return;
      appliedSearch = location.search;
      const query = new URLSearchParams(appliedSearch);
      const service = query.get('service');
      const reference = query.get('concept') ?? '';
      setAnswers(previous => ({
        ...previous,
        service: isService(service) ? service : previous.service,
        reference: conceptLabel(reference) ? reference : '',
      }));
    }

    function applyService(event: Event) {
      const service = (event as CustomEvent<unknown>).detail;
      if (!isService(service)) return;
      setAnswers(previous => ({ ...previous, service }));
      setStep(1);
      setReview(false);
      setSending(false);
      setSent(false);
      setShowCopyField(false);
      setStatus(`${service} selected.`);
    }

    function applyReference(event: Event) {
      const reference = (event as CustomEvent<unknown>).detail;
      if (typeof reference !== 'string' || !conceptLabel(reference)) return;
      appliedSearch = location.search;
      setAnswers(previous => ({ ...previous, reference }));
      setReview(false);
      setSending(false);
      setSent(false);
      setShowCopyField(false);
    }

    applyQuery();
    setReady(true);
    window.addEventListener('popstate', applyQuery);
    window.addEventListener(INQUIRY_SERVICE_EVENT, applyService);
    window.addEventListener(WORK_REFERENCE_EVENT, applyReference);
    return () => {
      window.removeEventListener('popstate', applyQuery);
      window.removeEventListener(INQUIRY_SERVICE_EVENT, applyService);
      window.removeEventListener(WORK_REFERENCE_EVENT, applyReference);
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    window.dispatchEvent(new CustomEvent('vince:survey-state', {
      detail: { step, service: answers.service, timing: answers.timing, review },
    }));
  }, [ready, step, answers.service, answers.timing, review]);

  useEffect(() => {
    if (!focusHeading.current || !heading.current) return;
    focusHeading.current = false;
    heading.current.focus({ preventScroll: true });
    const { top, bottom } = heading.current.getBoundingClientRect();
    if (top < 72 || bottom > innerHeight) heading.current.scrollIntoView({ block: 'center', behavior: 'instant' });
  }, [step, review]);

  useEffect(() => {
    if (!showCopyField) return;
    copyField.current?.focus();
    copyField.current?.select();
  }, [showCopyField]);

  function update<K extends keyof typeof initialAnswers>(key: K, value: (typeof initialAnswers)[K]) {
    setAnswers(previous => ({ ...previous, [key]: value }));
  }

  function toggleFeature(feature: string) {
    setAnswers(previous => ({
      ...previous,
      features: previous.features.includes(feature) ? previous.features.filter(current => current !== feature) : [...previous.features, feature],
    }));
  }

  function chooseService(service: Service) {
    update('service', service);
    setStatus('');
  }

  function goTo(next: Step, showReview = false) {
    focusHeading.current = true;
    setStep(next);
    setReview(showReview);
    setSending(false);
    setSent(false);
    setShowCopyField(false);
    setStatus('');
  }

  function moveRim(event: MouseEvent<HTMLLabelElement>) {
    if (document.documentElement.dataset.motion === 'paused') return;
    const element = event.currentTarget;
    const bounds = element.getBoundingClientRect();
    element.style.setProperty('--interview-x', `${event.clientX - bounds.left}px`);
  }

  function handleKeys(event: KeyboardEvent<HTMLFormElement>) {
    if (step !== 1 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.repeat) return;
    const target = event.target as HTMLElement;
    const service = /^[1-7]$/.test(event.key) ? serviceChoices[Number(event.key) - 1] : undefined;
    if (service) {
      event.preventDefault();
      chooseService(service);
      event.currentTarget.querySelectorAll<HTMLInputElement>('input[name="service"]')[Number(event.key) - 1]?.focus();
    } else if (event.key === 'Enter' && target.matches('input[name="service"]')) {
      event.preventDefault();
      event.currentTarget.requestSubmit();
    }
  }

  function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || review || !answers.service) return;
    if (step === 1) return goTo(2);
    if (!answers.timing) return;
    if (step === 2) return goTo(3);

    const form = event.currentTarget;
    const name = form.elements.namedItem('name') as HTMLInputElement;
    const message = form.elements.namedItem('message') as HTMLTextAreaElement;
    name.setCustomValidity(answers.name.trim() ? '' : 'Enter your name.');
    message.setCustomValidity(answers.message.trim() ? '' : 'Describe your project in a few words.');
    if (form.reportValidity()) goTo(3, true);
  }

  function addPrompt(prompt: string) {
    const existing = answers.message.trimEnd();
    update('message', `${existing}${existing ? '\n\n' : ''}${prompt}`.slice(0, 900));
    messageField.current?.setCustomValidity('');
    messageField.current?.focus();
  }

  const reference = referenceTitles[answers.reference];
  const editable = answers.service === 'Editable website / CMS' || answers.features.includes('Editable CMS');
  const cadence = answers.service ? serviceDetails[answers.service].cadence : '';
  const recipient = portfolio.site.email;
  const rows = [
    { label: 'Name', value: answers.name.trim() },
    { label: 'Reply email', value: answers.email.trim() },
    { label: 'Service', value: answers.service },
    { label: 'Ideal timing', value: answers.timing },
    { label: 'Project stage', value: answers.readiness || 'Open to discussion' },
    ...(answers.features.length ? [{ label: 'Features', value: answers.features.join(', ') }] : []),
    ...(answers.budget ? [{ label: 'Budget', value: answers.budget }] : []),
    ...(answers.website ? [{ label: 'Current website', value: answers.website.trim() }] : []),
    ...(reference ? [{ label: 'Reference direction', value: reference }] : []),
    ...(editable ? [{ label: 'Editable website', value: 'Requested' }] : []),
  ];
  const subject = `Project inquiry: ${answers.service}`;
  const body = [
    'Hi Vince,',
    `I’m ${answers.name.trim()}. I’d like to talk about a project.`,
    rows.slice(1).map(({ label, value }) => `${label}: ${value}`).join('\n'),
    answers.message.trim(),
    `Thanks,\n${answers.name.trim()}`,
  ].join('\n\n');
  const encodedDraft = new URLSearchParams({ subject, body: body.replace(/\r?\n/g, '\r\n') }).toString().replace(/\+/g, '%20');
  const brief = `To: ${recipient}\nSubject: ${subject}\n\n${body}`;

  async function sendBriefDirectly() {
    if (sending || sent) return;
    setSending(true);
    setStatus('Sending project brief…');
    try {
      const response = await fetch('/api/contact/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...answers, editable, companyFax }),
      });
      const data = (await response.json().catch(() => null)) as { ok?: boolean; message?: string } | null;
      if (response.ok && data?.ok) {
        setSent(true);
        setStatus(`Project brief sent directly to ${recipient}. Vince will reply within 24 hours.`);
      } else {
        setStatus(
          data?.message ||
            'Direct email routing is finishing setup — click "Open email draft" or copy your brief below to send immediately.',
        );
      }
    } catch {
      setStatus('Connection error while sending — click "Open email draft" or copy your brief below.');
    } finally {
      setSending(false);
    }
  }

  async function copyBrief() {
    try {
      await navigator.clipboard.writeText(brief);
      setShowCopyField(false);
      setStatus(`Brief copied. Paste it into a message to ${recipient}.`);
    } catch {
      setShowCopyField(true);
      setStatus('Copy the selected brief and paste it into your email.');
    }
  }

  return (
    <form id="contact-form" className="project-survey project-interview" data-interview-console data-survey-step={step}
      data-brief-ready={review ? '' : undefined} data-reference-direction={answers.reference || undefined}
      aria-labelledby="project-survey-heading" onSubmit={advance} onKeyDown={handleKeys}>
      <span id="connect" className="project-survey-anchor" tabIndex={-1} onFocus={() => heading.current?.focus({ preventScroll: true })} />
      <ol className="interview-steps" aria-label="Project brief steps">
        {stages.map(stage => {
          const complete = stage.id < step || review;
          const summary = stage.id === 1 ? answers.service : stage.id === 2 ? answers.timing : '';
          return <li key={stage.id}>
            <button type="button" disabled={stage.id >= step} data-complete={complete} aria-current={stage.id === step ? 'step' : undefined}
              onClick={() => goTo(stage.id)}>
              <span className="interview-step-id">{complete ? <Check size={13} aria-hidden="true" /> : `0${stage.id}`}</span>
              <span>{stage.label}{complete && summary && <small>{summary}</small>}</span>
            </button>
          </li>;
        })}
      </ol>
      <div className="interview-filament" data-progress={step} aria-hidden="true"><span /></div>

      <div className="interview-body" data-interview-step={step} key={`${step}-${review}`}>
        <h3 ref={heading} id="project-survey-heading" tabIndex={-1}>{review ? (sent ? 'Brief transmitted.' : 'Brief ready.') : stages[step - 1].question}</h3>
        {step === 1 && <fieldset className="interview-services" aria-labelledby="project-survey-heading">
          {serviceChoices.map((service, index) => {
            const { Icon, hint } = serviceDetails[service];
            return <label key={service} className="interview-service" onMouseMove={moveRim} onClick={() => chooseService(service)}>
              <input name="service" type="radio" value={service} required checked={answers.service === service}
                aria-keyshortcuts={String(index + 1)} onChange={() => chooseService(service)} />
              <Icon className="interview-service-icon" size={20} aria-hidden="true" />
              <span className="interview-service-copy"><strong>{service}</strong><small>{hint}</small></span>
              <kbd aria-hidden="true">{index + 1}</kbd>
            </label>;
          })}
        </fieldset>}

        {step === 2 && <div className="interview-scope">
          <PickOne name="timing" legend="Target launch window" options={launchWindows} value={answers.timing} onChange={value => update('timing', value)} required />
          <fieldset className="interview-fieldset">
            <legend>Features <span>Optional</span></legend>
            <div className="interview-chips">
              {features.map(feature => <button className="interview-chip" key={feature} type="button" aria-pressed={answers.features.includes(feature)}
                onClick={() => toggleFeature(feature)}>{answers.features.includes(feature) ? <Check size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}{feature}</button>)}
            </div>
          </fieldset>
          <PickOne name="budget" legend="Budget range (optional)" options={budgets} value={answers.budget} onChange={value => update('budget', value)} />
          <details className="project-survey-preferences">
            <summary>More project context <ChevronDown size={16} aria-hidden="true" /></summary>
            <PickOne name="readiness" legend="What do you have so far?" options={readinessChoices} value={answers.readiness} onChange={value => update('readiness', value)} />
          </details>
        </div>}

        {step === 3 && !review && <>
          <div className="interview-selection" aria-label="Selected project details">
            <button type="button" onClick={() => goTo(1)} aria-label={`Change service: ${answers.service}`}>{answers.service}<Settings2 size={13} aria-hidden="true" /></button>
            <button type="button" onClick={() => goTo(2)} aria-label={`Change timing: ${answers.timing}`}>{answers.timing}<Settings2 size={13} aria-hidden="true" /></button>
            {answers.features.map(feature => <button type="button" key={feature} aria-label={`Remove ${feature}`} onClick={() => toggleFeature(feature)}>{feature}<X size={13} aria-hidden="true" /></button>)}
            {answers.budget && <button type="button" aria-label={`Remove budget: ${answers.budget}`} onClick={() => update('budget', '')}>{answers.budget}<X size={13} aria-hidden="true" /></button>}
            {reference && <button type="button" aria-label={`Remove reference: ${reference}`} onClick={() => update('reference', '')}>{reference}<X size={13} aria-hidden="true" /></button>}
          </div>
          <div className="project-survey-fields">
            <label className="project-survey-field" htmlFor="contact-name">Your name
              <input id="contact-name" name="name" autoComplete="name" required maxLength={100} value={answers.name}
                onChange={event => { event.currentTarget.setCustomValidity(''); update('name', event.currentTarget.value); }} />
            </label>
            <label className="project-survey-field" htmlFor="contact-email">Email address
              <input id="contact-email" type="email" name="email" autoComplete="email" required maxLength={160} value={answers.email} onChange={event => update('email', event.currentTarget.value)} />
            </label>
            <label className="project-survey-field project-survey-wide" htmlFor="contact-website">Current website URL (optional)
              <input id="contact-website" type="url" name="website" autoComplete="url" maxLength={240} placeholder="https://example.com" value={answers.website} onChange={event => update('website', event.currentTarget.value)} />
            </label>
            <label className="project-survey-field project-survey-wide" htmlFor="contact-message">What are you building and what does success look like?
              <textarea id="contact-message" ref={messageField} name="message" rows={3} data-lenis-prevent required maxLength={900}
                value={answers.message} onChange={event => { event.currentTarget.setCustomValidity(''); update('message', event.currentTarget.value); }} />
            </label>
            <input className="interview-honeypot" type="text" name="company_fax" tabIndex={-1} autoComplete="off" aria-hidden="true"
              value={companyFax} onChange={event => setCompanyFax(event.currentTarget.value)} />
          </div>
          <div className="interview-chips interview-prompts" aria-label="Project brief starters">
            {starterPrompts.map(({ label, text }) => <button className="interview-chip" type="button" key={label} onClick={() => addPrompt(text)}><Plus size={14} aria-hidden="true" />{label}</button>)}
          </div>
          <details className="project-survey-preferences">
            <summary>Reference direction <ChevronDown size={16} aria-hidden="true" /></summary>
            <label className="project-survey-field" htmlFor="contact-reference">Website concept (optional)
              <select id="contact-reference" name="reference" value={answers.reference} onChange={event => update('reference', event.currentTarget.value)}>
                <option value="">No preference</option>
                {Object.entries(conceptLabels).map(([slug, label]) => <option key={slug} value={slug}>{referenceTitles[slug] || label}</option>)}
              </select>
            </label>
          </details>
        </>}

        {review && <div className="project-survey-review interview-receipt">
          <p>{sent ? `Your brief has been delivered to ${recipient}.` : 'Review your brief, then send it directly or open it in your email app.'}</p>
          <dl>{rows.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          <label className="project-survey-field" htmlFor={showCopyField ? 'survey-copy-brief' : 'contact-review-goals'}>
            {showCopyField ? 'Brief to copy' : 'Project goals'}
            <textarea ref={copyField} id={showCopyField ? 'survey-copy-brief' : 'contact-review-goals'} rows={2} data-lenis-prevent readOnly value={showCopyField ? brief : answers.message.trim()} />
          </label>
          <p className="interview-receipt-clock">Naga City time <ManilaClock /></p>
        </div>}
      </div>

      <div className="interview-cadence" aria-live="polite">
        <span>Scope preview</span>
        {cadence ? <p><strong>{cadence}</strong> typical cadence <span aria-hidden="true">·</span> Fixed-price quote before kickoff <span aria-hidden="true">·</span> Reply target within 24 hours</p>
          : <p>Choose a service to see a typical timeline.</p>}
      </div>
      <div className="project-survey-actions">
        {step > 1 && <button type="button" className="project-survey-back" onClick={() => goTo(review ? 3 : step === 3 ? 2 : 1)}><ArrowLeft size={16} aria-hidden="true" /> {review ? 'Edit brief' : 'Back'}</button>}
        {!review ? <button type="submit" className="project-survey-primary" disabled={!ready || (step === 1 && !answers.service) || (step === 2 && !answers.timing)}>
          {step === 1 ? 'Continue to scope' : step === 2 ? 'Continue to brief' : 'Review project brief'} <ArrowRight size={17} aria-hidden="true" />
        </button> : <div className="project-survey-draft-actions">
          <button type="button" className="project-survey-primary" data-sent={sent ? 'true' : undefined} disabled={sending || sent} onClick={sendBriefDirectly}>
            {sending ? <><Loader2 size={16} className="interview-spin" aria-hidden="true" /> Sending brief…</> : sent ? <><Check size={16} aria-hidden="true" /> Brief sent</> : <>Send project brief <Send size={16} aria-hidden="true" /></>}
          </button>
          <a href={`mailto:${recipient}?${encodedDraft}`} onClick={() => setStatus('If your email app doesn’t open, copy the brief and paste it into a new message.')}>Open email draft <ArrowUpRight size={16} aria-hidden="true" /></a>
          <button type="button" className="project-survey-copy" onClick={copyBrief}><Copy size={16} aria-hidden="true" /> Copy project brief</button>
          <button type="button" className="interview-reset" onClick={() => { setAnswers(initialAnswers); setCompanyFax(''); goTo(1); }}>Start another brief</button>
        </div>}
      </div>
      <p className="project-survey-status" role="status" data-sent={sent ? 'true' : undefined}>{status || (!review && reference ? `Reference direction · ${reference}` : '')}</p>
    </form>
  );
}

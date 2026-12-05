import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button } from './eli/button';
import { airPremiaPrograms } from './air-premia-profile.js';
import { TeamsPilot, canOpenTeamsPilot } from './teams-pilot';
import { MicrosoftOperations } from './microsoft-operations';
import { googleApiSetupLinks, providerSetupLinks } from '../src/app-connection-setup.mjs';

export const providerName = (p) => ({
  slack: 'Slack',
  notion: 'Notion',
  graph: 'OneDrive',
  sharepoint: 'SharePoint',
  'microsoft-lists': 'Microsoft Lists',
  'forms-workbook': 'Microsoft Forms 응답 문서',
  google: 'Google Drive',
  gmail: 'Gmail',
  'google-calendar': 'Google Calendar',
  dropbox: 'Dropbox',
  box: 'Box',
  typeform: 'Typeform',
  'outlook-mail': 'Outlook 메일',
  'outlook-calendar': 'Outlook 일정',
  teams: 'Microsoft Teams',
  planner: 'Microsoft Planner',
  jira: 'Jira',
  'jira-service-management': 'Jira Service Management',
  confluence: 'Confluence',
  asana: 'Asana',
  'naver-works-approval': '네이버웍스 결재',
  'naver-works-attendance': '네이버웍스 근태',
  'hiworks-approval': '하이웍스 전자결재',
  'hiworks-expense': '하이웍스 비용 정산',
  dooray: '두레이 프로젝트',
}[p] || p);

const list = (value) => (Array.isArray(value) ? value : []);
const text = (value) => (
  value == null ? ''
    : typeof value === 'string' ? value
      : value?.text || value?.template || value?.summary || value?.message || value?.reason || value?.label || value?.question || JSON.stringify(value ?? '')
);

const CONNECTION_CATEGORIES = [
  ['conversation', '교육 대화'],
  ['documents', '문서·파일'],
  ['communication', '메일·일정'],
  ['workflow', '설문·업무'],
  ['business', '결재·근태·정산'],
];

const DOCUMENT_HINTS = {
  notion: '앱에 공유한 Notion 페이지',
  graph: 'OneDrive 파일 또는 폴더',
  sharepoint: 'SharePoint 교육 파일 또는 폴더',
  'microsoft-lists': '승인할 목록 항목',
  'forms-workbook': 'Forms 응답 Excel 통합 문서',
  google: 'Google Drive 파일 또는 폴더',
  gmail: '교육용 메일 스레드',
  'google-calendar': '기본 캘린더의 교육용 일정',
  dropbox: 'Dropbox 파일 또는 폴더',
  box: 'Box 파일 또는 폴더',
  typeform: '교육용 설문',
  'outlook-mail': '교육용 메일',
  'outlook-calendar': '교육용 일정',
  teams: '교육용 채널',
  planner: '교육용 업무',
  jira: '교육용 이슈',
  'jira-service-management': '교육용 요청',
  confluence: '교육용 페이지',
  asana: '교육용 업무',
  'naver-works-approval': '교육용 결재 문서',
  'naver-works-attendance': '교육용 근태 자료',
  'hiworks-approval': '교육용 결재 문서',
  'hiworks-expense': '교육용 정산 문서',
  dooray: '교육용 프로젝트 업무',
};
const directResourceApps = new Set([
  'jira', 'jira-service-management', 'confluence', 'asana', 'naver-works-approval', 'naver-works-attendance',
  'hiworks-approval', 'hiworks-expense', 'dooray',
]);
const resourceContainers = {
  jira: ['Jira 사이트 주소', 'https://회사.atlassian.net'],
  'jira-service-management': ['Jira 서비스 사이트 주소', 'https://회사.atlassian.net'],
  confluence: ['Confluence 사이트 주소', 'https://회사.atlassian.net'],
  asana: ['Asana 프로젝트 링크 또는 ID', 'Asana 프로젝트 링크'],
};

function connectionOptions(setup = {}) {
  return [
    { id: 'slack', category: 'conversation', description: '과제 카드와 AI 대화, 인계 확인', enabled: Boolean(setup.slackOAuthConfigured) },
    { id: 'teams', category: 'conversation', description: setup.teamsPilot ? '교육 채널 대화 읽기와 OJT-10 파일럿' : '선택한 채널 대화 읽기' },
    { id: 'notion', category: 'documents', description: '승인한 페이지와 본문 읽기' },
    { id: 'graph', category: 'documents', description: 'OneDrive에 저장한 문서와 표 읽기' },
    { id: 'sharepoint', category: 'documents', description: '지정 사이트의 교육용 문서함과 파일 버전 읽기' },
    { id: 'google', category: 'documents', description: 'Drive·Docs·Sheets 자료 읽기' },
    { id: 'dropbox', category: 'documents', description: '선택한 파일과 폴더 읽기' },
    { id: 'box', category: 'documents', description: '선택한 파일과 폴더 읽기' },
    { id: 'gmail', category: 'communication', description: '선택한 교육용 메일 스레드 읽기' },
    { id: 'outlook-mail', category: 'communication', description: '선택한 교육용 메일 원문 읽기' },
    { id: 'google-calendar', category: 'communication', description: '선택한 교육용 일정 읽기' },
    { id: 'outlook-calendar', category: 'communication', description: '선택한 교육용 일정과 참석자 읽기' },
    { id: 'typeform', category: 'workflow', description: '교육용 설문과 완료 응답 읽기' },
    { id: 'forms-workbook', category: 'workflow', description: 'OneDrive에 저장된 Forms 응답 Excel 통합 문서 읽기' },
    { id: 'microsoft-lists', category: 'workflow', description: '지정한 목록 항목의 제목·상태와 버전 읽기' },
    { id: 'planner', category: 'workflow', description: '선택한 업무와 인계 상태 읽기' },
    { id: 'jira', category: 'workflow', description: '선택한 이슈의 내용과 상태 읽기' },
    { id: 'jira-service-management', category: 'workflow', description: '선택한 요청의 상태와 승인 기록 읽기' },
    { id: 'confluence', category: 'documents', description: '선택한 문서의 본문과 버전 읽기' },
    { id: 'asana', category: 'workflow', description: '선택한 업무의 내용과 완료 기록 읽기' },
    { id: 'dooray', category: 'workflow', description: '선택한 프로젝트 업무 읽기' },
    { id: 'naver-works-approval', category: 'business', description: '교육용 결재 상태 읽기' },
    { id: 'naver-works-attendance', category: 'business', description: '교육용 근태 기록 읽기' },
    { id: 'hiworks-approval', category: 'business', description: '교육용 전자결재 기록 읽기' },
    { id: 'hiworks-expense', category: 'business', description: '교육용 정산 상태 읽기' },
  ].map((p) => ({ ...p, enabled: p.enabled ?? Boolean(setup.documentOAuth?.[p.id] || setup.managedWorkApps?.[p.id]) }));
}

export function groupedConnections(connections) {
  const categories = new Map(connectionOptions().map(({ id, category }) => [id, category]));
  const groups = new Map(CONNECTION_CATEGORIES.map(([id, label]) => [id, [label, []]]));
  for (const connection of connections) groups.get(categories.get(connection.provider) || 'workflow')[1].push(connection);
  return [...groups.values()].filter(([, records]) => records.length);
}

function ModalHeader({ title, onClose }) {
  return (
    <header>
      <h2 id="modal-title">{title}</h2>
      <button type="button" className="close-button" onClick={onClose} aria-label="창 닫기">×</button>
    </header>
  );
}

function ConnectionOperations({ connection }) {
  const cap = connection.capabilities || {};
  const ops = [
    ['sourceRead', '자료 읽기'],
    ['post', '메시지 발송'],
    ['handoff', '인계 감지'],
  ];
  return (
    <div className="connection-operations" aria-label="확인한 연결 동작">
      {ops.map(([key, label]) => {
        const verified = connection.status === 'active' && cap[key] === true;
        const readOnly = key !== 'sourceRead' && !['slack', 'teams'].includes(connection.provider) && !cap[key];
        return (
          <span key={key} className={`operation ${verified ? 'verified' : ''}`}>
            <i aria-hidden="true">{verified ? '✓' : readOnly ? '—' : '·'}</i>
            {label}
            <strong>{verified ? '확인' : readOnly ? '미지원' : '미확인'}</strong>
          </span>
        );
      })}
    </div>
  );
}

function ConnectionsModal({ initialRoute, initialCategory, initialData, ctx }) {
  const [route, setRoute] = useState(initialRoute);
  const [data, setData] = useState(initialData);
  const [category, setCategory] = useState(initialCategory || 'conversation');
  const [busy, setBusy] = useState(false);
  const [programs, setPrograms] = useState(() => list(initialData?.airPremia?.selected));
  const [programsSaved, setProgramsSaved] = useState(false);
  const [modalError, setModalError] = useState('');
  const [appErrorCode, setAppErrorCode] = useState('');

  // Async resource states for OAuth callback pickers
  const [slackChannels, setSlackChannels] = useState(null);
  const [docResources, setDocResources] = useState(null);

  // Form states
  const [agentProvider, setAgentProvider] = useState(initialData?.setup?.aiProvider === 'gemini' ? 'gemini' : 'openai');
  const [docLocation, setDocLocation] = useState('');
  const [siteUrl, setSiteUrl] = useState('');
  const [listId, setListId] = useState('');
  const [siteLists, setSiteLists] = useState([]);
  const [selectedSite, setSelectedSite] = useState('');

  useEffect(() => {
    setRoute(initialRoute);
    setModalError('');
    setAppErrorCode('');
    if (initialData) {
      setData(initialData);
      setPrograms(list(initialData.airPremia?.selected));
      setAgentProvider(initialData.setup?.aiProvider === 'gemini' ? 'gemini' : 'openai');
    }
  }, [initialRoute, initialData]);

  useEffect(() => {
    if (initialCategory) setCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    let cancelled = false;
    setModalError('');
    setAppErrorCode('');
    if (route.view === 'slack-channels' && route.installId) {
      setSlackChannels(null);
      ctx.api('/api/slack/installations/' + encodeURIComponent(route.installId) + '/channels')
        .then((res) => { if (!cancelled) setSlackChannels(res); })
        .catch((error) => { if (!cancelled) setModalError(error.message); });
    }
    if (route.view === 'document-resource' && route.installId) {
      setDocResources(null);
      setDocLocation('');
      setSelectedSite(''); setSiteUrl(data?.setup?.previewSharePointSite || ''); setListId(''); setSiteLists([]);
      if (['sharepoint', 'microsoft-lists'].includes(route.provider)) return () => { cancelled = true; };
      if (directResourceApps.has(route.provider)) {
        setDocResources([]);
        return () => { cancelled = true; };
      }
      const endpoint = '/api/document-oauth/installations/' + encodeURIComponent(route.installId) + '/resource';
      ctx.api(endpoint)
        .then((res) => { if (!cancelled) setDocResources(list(res.files)); })
        .catch((error) => {
          if (cancelled) return;
          setModalError(error.message);
          setAppErrorCode(error.data?.code || '');
          if (route.provider === 'notion') setDocResources([]);
        });
    }
    return () => { cancelled = true; };
  }, [route]);

  async function syncOverview() {
    const fresh = await ctx.refresh(true);
    if (fresh) setData(fresh);
  }

  async function runAction(operation) {
    if (busy) return;
    setBusy(true);
    setModalError('');
    setAppErrorCode('');
    try {
      await operation();
    } catch (error) {
      setModalError(error.message);
      setAppErrorCode(error.data?.code || '');
      ctx.showToast(error.message);
    } finally {
      setBusy(false);
    }
  }

  function closeModal() {
    ctx.closeModal();
  }

  const connections = list(data?.connections).filter(c => c.status !== 'revoked');
  const activeConnections = connections.filter((c) => c.status === 'active');
  const setup = data?.setup || {};
  const authorizedApps = data?.authorizedApps || {};
  const accounts = Object.entries(authorizedApps);
  const workAppsEnabled = data?.educationFeatures?.workApps !== false;
  const openEducationLocation = (provider, installId) => setRoute({
    view: provider === 'slack' ? 'slack-channels' : 'document-resource', provider, installId,
  });

  async function startAuthorization(provider, force = false) {
    const notionOrigin = setup.notionSetup?.startOrigin;
    if (provider === 'notion' && notionOrigin && window.location.origin !== notionOrigin) {
      window.location.assign(new URL(ctx.embedded ? '/admin/ojt#notion-connect' : '/#notion-connect', notionOrigin).href);
      return;
    }
    const result = await ctx.post(`/api/app-connections/${encodeURIComponent(provider)}/start`, { force });
    if (result.status === 'connected') {
      openEducationLocation(provider, result.installId);
      return;
    }
    window.location.assign(result.url);
  }

  if (route.view === 'disconnect-all') {
    return <div className="modal-body" data-react-modal="true" aria-busy={busy}>
      <ModalHeader title="업무앱 연결 모두 해제" onClose={closeModal} />
      <p>OJT에 저장한 계정 승인과 교육 위치 사용을 해제합니다. 연결한 앱으로 진행 중인 실습은 확인이 보류될 수 있어요.</p>
      {modalError && <p className="error-text" role="alert">{modalError}</p>}
      <div className="modal-actions">
        <Button variant="ghost" color="neutral" icon={null} disabled={busy} onClick={() => setRoute({ view: 'settings' })}>돌아가기</Button>
        <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void runAction(async () => {
          await ctx.post('/api/app-connections/disconnect-all', { confirmed: true });
          await syncOverview();
          setRoute({ view: 'picker' });
          ctx.showToast('OJT에서 업무앱 연결을 모두 해제했어요.');
        })}>모두 해제</button>
      </div>
    </div>;
  }

  if (route.view === 'account-connected') {
    return (
      <div className="modal-body" data-react-modal="true">
        <ModalHeader title={`${providerName(route.provider)} 연결 완료`} onClose={closeModal} />
        <p>계정 승인이 저장됐어요. 과제에 사용할 위치는 지금 고르거나 나중에 설정할 수 있어요.</p>
        <div className="modal-actions">
          <Button variant="outline" color="neutral" icon={null} onClick={() => openEducationLocation(route.provider, route.installId)}>
            교육 위치 선택
          </Button>
          <Button icon={null} onClick={closeModal}>완료</Button>
        </div>
      </div>
    );
  }

  if (route.view === 'settings') {
    const savedPrograms = list(data?.airPremia?.selected);
    const programsChanged = programs.length !== savedPrograms.length || programs.some(id => !savedPrograms.includes(id));
    const trainingGroup = (title, options) => (
      <fieldset className="air-premia-programs">
        <legend>{title}</legend>
        {options.map(program => (
          <div className="training-settings-choice" key={program.id}>
            <label className="check-line">
              <input type="checkbox" checked={programs.includes(program.id)} disabled={busy} onChange={event => {
                const checked = event.currentTarget.checked;
                setProgramsSaved(false);
                setPrograms(previous => checked ? [...previous, program.id] : previous.filter(id => id !== program.id));
              }} />
              <span>{program.name}</span>
            </label>
            {program.type === 'simulation' && <Button type="button" variant="outline" color="neutral" icon={null}
              data-air-premia-simulation={program.id} aria-label={program.name + ' 미리보기'}>미리보기</Button>}
          </div>
        ))}
      </fieldset>
    );
    async function authorizeTraining(provider) {
      const result = await ctx.post('/api/app-connections/' + provider + '/start', { force: true });
      if (result.status === 'authorization_required') window.location.assign(result.url);
      else setModalError('Google 교육 API 설정을 확인해 주세요.');
    }
    return (
      <div className="modal-body" data-react-modal="true" aria-busy={busy}>
        <ModalHeader title="연결 및 설정" onClose={closeModal} />
        <p className="muted small">회사에서 승인한 업무 공간만 연결하세요.</p>
        {modalError && <p className="error-text" role="alert" style={{ marginTop: '12px' }}>{modalError}</p>}
        {data?.airPremia && <details className="details">
          <summary>공통 OJT에 사용할 앱과 교육용 화면</summary>
          <p className="muted small">저장한 항목은 공통 OJT에 표시돼요. 실제 업무앱 승인은 아래 ‘업무앱 추가’에서 진행하세요.</p>
          <form onSubmit={event => {
            event.preventDefault();
            void runAction(async () => {
              await ctx.post('/api/air-premia/programs', { providers: programs });
              await syncOverview();
              setProgramsSaved(true);
            });
          }}>
            {trainingGroup('업무앱', airPremiaPrograms.filter(program => program.type === 'api'))}
            {trainingGroup('교육용 화면', airPremiaPrograms.filter(program => program.type === 'simulation'))}
            <div className="modal-actions">
              {programsSaved && <p className="muted small" role="status">교육 프로그램을 저장했어요.</p>}
              <Button type="submit" icon={null} disabled={busy || !programsChanged}>교육 프로그램 저장</Button>
            </div>
          </form>
        </details>}
        {data?.educationFeatureLabels && <details className="details">
          <summary>회사 교육 기능</summary>
          {Object.entries(data.educationFeatureLabels).map(([feature, label]) => <label className="check-line" key={feature}>
            <input type="checkbox" checked={data.educationFeatures[feature] === true} disabled={busy} onChange={(event) => {
              const enabled = event.currentTarget.checked;
              void runAction(async () => { await ctx.post('/api/settings/education-features', { feature, enabled }); await syncOverview(); });
            }} /><span>{label}</span>
          </label>)}
        </details>}
        {accounts.map(([provider, account]) => (
          <div className="connection-row" key={provider}>
            <div className="row-main">
              <strong>{providerName(provider)}</strong>
              <p>{setup.managedWorkApps?.[provider] ? '읽을 자료 위치를 선택해 주세요.' : '계정 승인 완료'}</p>
            </div>
            <div className="row-actions">
              <Button variant="outline" color="neutral" icon={null} disabled={busy} onClick={() => openEducationLocation(provider, account.installId)}>
                교육 위치 선택
              </Button>
              <Button variant="ghost" color="neutral" icon={null} disabled={busy} onClick={() => void runAction(() => startAuthorization(provider, true))}>
                계정 다시 연결
              </Button>
            </div>
          </div>
        ))}
        {connections.length ? connections.map((c) => (
          <div className="connection-row" key={c.id}>
            <div className="row-main">
              <strong>{c.name || providerName(c.provider)}</strong>
              <p>{[providerName(c.provider), c.provider === 'teams' && c.sourceLabel, `승인 위치 ${list(c.resourceIds).length}개`].filter(Boolean).join(' · ')}</p>
              <ConnectionOperations connection={c} />
              {c.capabilities?.error && <p>{text(c.capabilities.error)}</p>}
            </div>
            <div className="row-actions">
              <Button
                variant="solid"
                color="neutral"
                size="medium"
                icon={null}
                disabled={busy}
                onClick={() => setRoute({ view: 'probe', connectionId: c.id })}
              >
                연결 확인
              </Button>
              {setup.teamsPilot === true && canOpenTeamsPilot(c) && (
                <Button
                  variant="outline"
                  color="neutral"
                  size="medium"
                  icon={null}
                  disabled={busy}
                  onClick={() => setRoute({ view: 'teams-pilot', connectionId: c.id })}
                >
                  Teams 파일럿
                </Button>
              )}
              {c.documentInstallId && c.approved?.read && ['planner', 'outlook-mail', 'outlook-calendar'].includes(c.provider) && <Button
                variant="outline" color="neutral" size="medium" icon={null} disabled={busy}
                onClick={() => setRoute({ view: 'microsoft-operations', connectionId: c.id })}>Microsoft 인계 확인</Button>}
            </div>
          </div>
        )) : !accounts.length && (
          <div className="empty" style={{ marginTop: '20px' }}>
            <h3>아직 연결한 업무앱이 없어요</h3>
            <p>먼저 자료를 읽을 앱과 교육용 메시지를 보낼 앱을 연결하세요.</p>
          </div>
        )}
        <div className="modal-actions">
          {(accounts.length > 0 || activeConnections.length > 0) && <Button variant="ghost" color="neutral" icon={null} disabled={busy}
            onClick={() => setRoute({ view: 'disconnect-all' })}>전체 연결 해제</Button>}
          <Button icon={null} disabled={busy} onClick={() => setRoute({ view: 'picker' })}>
            업무앱 추가
          </Button>
        </div>
        {data?.airPremia && <details className="details">
          <summary>Google 교육 계정</summary>
          <div className="row-actions">
            {setup.documentOAuth?.['google-training'] ?
              <Button variant="outline" color="neutral" icon={null} disabled={busy} onClick={() => void runAction(() => authorizeTraining('google-training'))}>
                {authorizedApps['google-training'] ? 'Google 교육 계정 다시 승인' : 'Google 교육 계정 승인'}
              </Button> :
              <a className="btn btn-secondary" href={providerSetupLinks.google} target="_blank" rel="noopener noreferrer">Google 교육 API 설정</a>}
            {setup.documentOAuth?.['google-training-comms'] && ['gmail', 'google-calendar'].some(id => savedPrograms.includes(id)) &&
              <Button variant="outline" color="neutral" icon={null} disabled={busy} onClick={() => void runAction(() => authorizeTraining('google-training-comms'))}>
                {authorizedApps['google-training-comms'] ? '메일·일정 다시 승인' : '메일·일정 권한 승인'}
              </Button>}
          </div>
        </details>}
        {setup.ojtStorage && <div className="connection-row">
          <div className="row-main"><strong>비공개 교육 파일</strong><p>이 회사의 승인된 파일만 저장하고 내려받을 수 있어요.</p></div>
          <Button variant="outline" color="neutral" size="medium" icon={null} disabled={busy} onClick={() => void runAction(async () => {
            const { files } = await ctx.api('/api/ojt/files');
            setRoute({ view: 'files', files });
          })}>파일 관리</Button>
        </div>}
        <hr className="subtle-divider" />
        <div className="connection-row" style={{ paddingTop: 0, border: 0 }}>
          <div className="row-main">
            <strong>정식 OJT 제작·검토 AI</strong>
            <p>{setup.aiConfigured ? `${setup.aiProvider === 'gemini' ? 'Gemini' : 'OpenAI'} · ${setup.aiModel || '모델 연결 준비'}` : '승인된 회사 자료를 처리할 모델을 선택해 주세요.'}</p>
          </div>
          <Button
            variant="solid"
            color="neutral"
            size="medium"
            icon={null}
            disabled={busy}
            onClick={() => {
              setAgentProvider(setup.aiProvider === 'gemini' ? 'gemini' : 'openai');
              setRoute({ view: 'agent-ai' });
            }}
          >
            모델 설정
          </Button>
        </div>
        <div className="connection-row">
          <div className="row-main">
            <strong>사수 AI · Gemini</strong>
            <p>{setup.mentorConfigured ? '키 등록 완료' : '관리자 연결 필요'}</p>
          </div>
          <Button
            variant="solid"
            color="neutral"
            size="medium"
            icon={null}
            disabled={busy}
            onClick={() => setRoute({ view: 'mentor-settings' })}
          >
            사수 AI 설정
          </Button>
        </div>
        <details className="details">
          <summary>서버 연결 안내</summary>
          <p>접속 키와 AI 설정은 서버의 .env 파일에서 관리해요. 이 화면에는 키 값 대신 환경변수 이름만 저장해요.</p>
          <p style={{ marginTop: '8px' }}>앱을 연결한 뒤 자료 읽기·실습 읽기·메시지·인계를 각각 확인해야 발행할 수 있어요.</p>
        </details>
        {ctx.onLogout && <button
          type="button"
          className="text-button"
          disabled={busy}
          onClick={() => void runAction(async () => {
            await ctx.post('/api/logout');
            ctx.onLogout();
          })}
        >
          로그아웃
        </button>}
      </div>
    );
  }

  if (route.view === 'teams-pilot') {
    const connection = connections.find((c) => c.id === route.connectionId);
    return (
      <div className="modal-body" data-react-modal="true" aria-busy={busy}>
        <ModalHeader title="Teams 파일럿 · OJT-10" onClose={closeModal} />
        {modalError && <p className="error-text" role="alert">{modalError}</p>}
        <TeamsPilot
          key={route.connectionId}
          connection={connection}
          data={data}
          busy={busy}
          post={ctx.post}
          runAction={runAction}
          refresh={syncOverview}
          onBack={() => setRoute({ view: 'settings' })}
        />
      </div>
    );
  }

  if (route.view === 'microsoft-operations') {
    const connection = activeConnections.find(c => c.id === route.connectionId);
    return <div className="modal-body" data-react-modal="true" aria-busy={busy}>
      <ModalHeader title="Microsoft 인계 확인" onClose={closeModal} />
      {modalError && <p className="error-text" role="alert">{modalError}</p>}
      {connection && <MicrosoftOperations connection={connection} busy={busy} post={ctx.post} run={runAction} canReply={setup.outlookPilot === true} />}
      <Button variant="ghost" color="neutral" icon={null} disabled={busy} onClick={() => setRoute({ view: 'settings' })}>뒤로</Button>
    </div>;
  }

  if (route.view === 'files') return <div className="modal-body" data-react-modal="true" aria-busy={busy}>
    <ModalHeader title="비공개 교육 파일" onClose={closeModal} />
    {modalError && <p className="error-text" role="alert">{modalError}</p>}
    {route.files.length ? <ul>{route.files.map(file => <li key={file.id}><a href={`/api/ojt/files/${encodeURIComponent(file.id)}`}>{file.name}</a></li>)}</ul> : <p>저장된 파일이 없어요.</p>}
    <form onSubmit={event => {
      event.preventDefault();
      const form = event.currentTarget;
      const file = new FormData(form).get('file');
      void runAction(async () => {
        if (!file?.size || file.size > 700000) throw new Error('700KB 이하의 교육 파일을 선택해 주세요.');
        const content = new Uint8Array(await file.arrayBuffer()).toBase64();
        const saved = await ctx.post('/api/ojt/files', { name: file.name, content });
        setRoute({ view: 'files', files: [...route.files, saved] });
        form.reset();
      });
    }}>
      <div className="field"><label htmlFor="ojt-private-file">승인된 교육 파일</label><input id="ojt-private-file" name="file" type="file" accept=".pdf,.txt,.docx,.xlsx" required /></div>
      <div className="modal-actions"><Button variant="ghost" color="neutral" icon={null} disabled={busy} onClick={() => setRoute({ view: 'settings' })}>뒤로</Button><Button type="submit" icon={null} disabled={busy}>파일 저장</Button></div>
    </form>
  </div>;

  if (route.view === 'picker') {
    const providers = connectionOptions(setup).filter(p => !initialRoute.providers || initialRoute.providers.includes(p.id));
    const categories = CONNECTION_CATEGORIES.filter(([id]) => providers.some(p => p.category === id));
    const visibleCategory = categories.some(([id]) => id === category) ? category : categories[0]?.[0];
    const companyApps = list(data?.companyApps);
    const choices = providers.filter(p => p.category === visibleCategory)
      .sort((a, b) => Number(companyApps.includes(b.id)) - Number(companyApps.includes(a.id)));
    return (
      <div className="modal-body" data-react-modal="true" aria-busy={busy}>
        <ModalHeader title="어떤 업무앱을 연결할까요?" onClose={closeModal} />
        <p className="muted small">사용할 업무앱을 골라 연결하세요.</p>
        {modalError && <p className="error-text" role="alert" style={{ marginTop: '12px' }}>{modalError}</p>}
        <div className="connection-category-list" role="group" aria-label="업무앱 종류">
          {categories.map(([id, name]) => (
            <button
              key={id}
              type="button"
              data-category={id}
              aria-pressed={visibleCategory === id}
              className={visibleCategory === id ? 'active' : ''}
              onClick={() => {
                setCategory(id);
                ctx.onCategoryChange?.(id);
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="connection-picker-list">
          {choices.map((p) => {
            const connected = activeConnections.filter((c) => c.provider === p.id);
            const hasRead = connected.some((c) => c.capabilities?.sourceRead);
            const account = authorizedApps[p.id];
            const label = !workAppsEnabled ? '회사 설정에서 연결 꺼짐' : hasRead ? '교육 위치 확인됨' : account && !setup.managedWorkApps?.[p.id] ? '계정 승인 완료'
              : account ? '자료 위치 선택 필요'
                : p.enabled ? (setup.managedWorkApps?.[p.id] ? '바로 연결 가능' : '권한 승인 필요') : '공급자 설정 필요';
            return (
              <div className="app-choice" key={p.id}>
                <div className="app-choice-label">
                  <div className={`provider-symbol ${p.id === 'slack' ? 'is-slack' : ''}`} aria-hidden="true">
                    {providerName(p.id).slice(0, 1)}
                  </div>
                  <div>
                    <h3>{providerName(p.id)}</h3>
                    <p>{p.description}</p>
                    <span className={`app-choice-state ${hasRead || account && !setup.managedWorkApps?.[p.id] ? 'verified' : ''}`}>{label}</span>
                    <label className="check-line">
                      <input type="checkbox" checked={companyApps.includes(p.id)} disabled={busy} onChange={(event) => {
                        const used = event.currentTarget.checked;
                        void runAction(async () => { await ctx.post('/api/settings/company-apps', { provider: p.id, used }); await syncOverview(); });
                      }} />
                      <span>우리 회사에서 사용</span>
                    </label>
                  </div>
                </div>
                {workAppsEnabled && !p.enabled && !account ? <a className="btn btn-secondary btn-small" href={providerSetupLinks[p.id]}
                  target="_blank" rel="noopener noreferrer" aria-label={`${providerName(p.id)} 설정 사이트 열기`}>설정 사이트 열기</a> : <Button
                  variant="solid"
                  color="neutral"
                  size="medium"
                  icon={null}
                  disabled={busy || !workAppsEnabled}
                  onClick={() => void runAction(() => startAuthorization(p.id))}
                >
                  {account ? '교육 위치 선택' : setup.managedWorkApps?.[p.id] ? '바로 연결' : '연결'}
                </Button>}
              </div>
            );
          })}
        </div>
        {workAppsEnabled && choices.some((p) => !p.enabled) && <p className="muted small">설정 사이트는 새 탭에서 열려요. 운영자가 등록을 마치면 이 화면에서 연결할 수 있어요.</p>}
        <div className="modal-actions">
          <Button variant="ghost" color="neutral" size="medium" icon={null} disabled={busy} onClick={() => setRoute({ view: 'settings' })}>
            연결 상태 보기
          </Button>
        </div>
      </div>
    );
  }

  if (route.view === 'slack-channels') {
    const channels = list(slackChannels?.channels);
    return (
      <div className="modal-body" data-react-modal="true" aria-busy={busy || !slackChannels}>
        <ModalHeader title="비공개 교육 채널 선택" onClose={closeModal} />
        <p>{slackChannels?.workspace || 'Slack'}에서 참여 중인 비공개 채널을 보여드려요.</p>
        {modalError && <p className="error-text" role="alert" style={{ marginTop: '12px' }}>{modalError}</p>}
        {!slackChannels && !modalError && <p className="notice info">채널 목록을 불러오고 있어요…</p>}
        {slackChannels && (channels.length ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const fields = Object.fromEntries(new FormData(event.currentTarget));
              void runAction(async () => {
                await ctx.post(`/api/slack/installations/${encodeURIComponent(route.installId)}/channels`, {
                  channelId: fields.channelId,
                  approved: Boolean(fields.approved),
                });
                closeModal();
                await ctx.refresh(true);
                ctx.showToast('Slack 교육 채널을 연결했어요.');
                ctx.onLocationRegistered?.();
              });
            }}
          >
            <div className="field">
              <label htmlFor="slack-channel-select">교육 채널</label>
              <select required id="slack-channel-select" name="channelId" defaultValue="">
                <option value="">채널을 선택하세요</option>
                {channels.map((channel) => (
                  <option key={channel.id} value={channel.id}>#{channel.name}</option>
                ))}
              </select>
            </div>
            <label className="check-line">
              <input type="checkbox" name="approved" required />
              <span>이 교육 채널에 봇을 추가하고, 메시지를 교육과 AI 검토에 사용하는 것을 승인해요.</span>
            </label>
            <div className="modal-actions">
              <Button type="submit" icon={null} disabled={busy}>채널 연결</Button>
            </div>
          </form>
        ) : (
          <p className="notice">참여 중인 비공개 채널이 없어요. Slack에서 교육 채널을 만든 뒤 다시 연결해 주세요.</p>
        ))}
      </div>
    );
  }

  if (route.view === 'document-resource') {
    const provider = route.provider;
    const hint = DOCUMENT_HINTS[provider] || '교육 자료';
    const files = list(docResources);
    const usesDatalist = ['google', 'notion'].includes(provider) || directResourceApps.has(provider);
    const container = resourceContainers[provider];
    const teamsPilotEnabled = provider === 'teams' && setup.teamsPilot === true;
    const needsSite = ['sharepoint', 'microsoft-lists'].includes(provider);
    const isLists = provider === 'microsoft-lists';
    const siteEndpoint = `/api/document-oauth/installations/${encodeURIComponent(route.installId)}/resource`;
    return (
      <div className="modal-body" data-react-modal="true" aria-busy={busy || (!needsSite && docResources === null && !modalError)}>
        <ModalHeader title={`${providerName(provider)} 자료 선택`} onClose={closeModal} />
        <p>{teamsPilotEnabled ? '파일럿에는 교육 발송 계정과 입사자 한 명만 참여하는 비공개 채널을 선택하세요.' : '교육에 사용할 자료를 지정하세요.'}</p>
        {modalError && <p className="error-text" role="alert" style={{ marginTop: '12px' }}>{modalError}</p>}
        {appErrorCode === 'GOOGLE_API_DISABLED' && googleApiSetupLinks[provider] && <div className="row-actions">
          <a className="btn btn-secondary btn-small" href={googleApiSetupLinks[provider]} target="_blank" rel="noopener noreferrer">Google API 설정 열기</a>
          <Button variant="ghost" color="neutral" icon={null} onClick={() => openEducationLocation(provider, route.installId)}>다시 확인</Button>
        </div>}
        {provider === 'forms-workbook' && <p className="muted">Forms에서 응답을 Excel로 연 뒤 OneDrive에 저장된 교육용 문서만 선택하세요.</p>}
        {container && <details className="details"><summary>앱에서 위치 찾아보기</summary><form onSubmit={event => {
          event.preventDefault();
          void runAction(async () => {
            const site = siteUrl.trim();
            const result = await ctx.api(`${siteEndpoint}?${new URLSearchParams({ site })}`);
            setSelectedSite(site);
            setDocResources(list(result.files));
          });
        }}>
          <div className="field"><label htmlFor="work-app-site">{container[0]}</label><input id="work-app-site" required value={siteUrl} disabled={busy} onChange={event => { setSiteUrl(event.target.value); setSelectedSite(''); setDocResources([]); }} placeholder={container[1]} /></div>
          <div className="modal-actions"><Button type="submit" icon={null} variant="outline" disabled={busy}>자료 목록 가져오기</Button></div>
        </form></details>}
        {needsSite && <form onSubmit={event => {
          event.preventDefault();
          setDocResources(null);
          setListId(''); setSiteLists([]);
          void runAction(async () => {
            const result = await ctx.api(`${siteEndpoint}?${new URLSearchParams({ site: siteUrl.trim() })}`);
            setSelectedSite(siteUrl.trim());
            if (isLists) setSiteLists(list(result.lists)); else setDocResources(list(result.files));
          });
        }}>
          <div className="field"><label htmlFor="m365-site">SharePoint 사이트 주소</label><input id="m365-site" type="url" required value={siteUrl} disabled={busy} onChange={event => { setSiteUrl(event.target.value); setSelectedSite(''); setDocResources(null); setSiteLists([]); setListId(''); }} placeholder="https://회사.sharepoint.com/sites/교육" /></div>
          <div className="modal-actions"><Button type="submit" icon={null} variant="outline" disabled={busy}>사이트 조회</Button></div>
        </form>}
        {isLists && selectedSite && (siteLists.length ? <div className="field"><label htmlFor="m365-list">교육 목록</label><select id="m365-list" value={listId} disabled={busy} onChange={event => {
          const next = event.target.value;
          setListId(next); setDocResources(null);
          if (next) void runAction(async () => setDocResources(list((await ctx.api(`${siteEndpoint}?${new URLSearchParams({ site: selectedSite, list: next })}`)).files)));
        }}><option value="">목록을 선택하세요</option>{siteLists.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div> : <p>선택할 교육 목록이 없어요.</p>)}
        {!needsSite && docResources === null && !modalError && <p className="notice info">승인된 자료 목록을 확인하고 있어요…</p>}
        {docResources !== null && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const formData = new FormData(event.currentTarget);
              const locationValue = String(formData.get('location') || '');
              const selectEl = event.currentTarget.elements.location;
              const sourceLabel = usesDatalist
                ? files.find((f) => f.id === locationValue)?.name || (directResourceApps.has(provider) ? locationValue.split(/[/?#]/).findLast(Boolean)?.slice(0, 60) : undefined)
                : selectEl?.selectedOptions?.[0]?.textContent;
              void runAction(async () => {
                await ctx.post(`/api/document-oauth/installations/${encodeURIComponent(route.installId)}/resource`, {
                  location: locationValue,
                  sourceLabel,
                  ...(needsSite && { siteUrl: selectedSite, ...(isLists && { listId }) }),
                  ...(container && selectedSite && { siteUrl: selectedSite }),
                  approved: Boolean(formData.get('approved')),
                  educationApproved: Boolean(formData.get('educationApproved')),
                });
                closeModal();
                await ctx.refresh(true);
                ctx.showToast('교육 자료를 연결했어요.');
                ctx.onLocationRegistered?.();
              });
            }}
          >
            <div className="field">
              <label htmlFor="oauth-resource">{hint}</label>
              {usesDatalist ? (
                <>
                  <input
                    id="oauth-resource"
                    name="location"
                    list="oauth-resource-list"
                    required
                    value={docLocation}
                    onChange={(event) => setDocLocation(event.target.value)}
                    placeholder={directResourceApps.has(provider) ? '교육용 원본 링크 또는 자료 ID 붙여넣기' : '목록에서 선택하거나 공유한 링크 입력'}
                  />
                  <datalist id="oauth-resource-list">
                    {files.map((file) => (
                      <option key={file.id} value={file.id} label={file.name} />
                    ))}
                  </datalist>
                </>
              ) : (
                <select id="oauth-resource" name="location" required defaultValue="">
                  <option value="">{files.length ? '연결할 항목을 선택하세요' : '연결할 항목이 없어요'}</option>
                  {files.map((file) => (
                    <option key={file.id} value={file.id}>{file.name}</option>
                  ))}
                </select>
              )}
            </div>
            <label className="check-line">
              <input type="checkbox" name="approved" required />
              <span>{provider === 'notion' ? '선택한 Notion 페이지의 본문 읽기를 승인해요.' : '이 자료의 읽기, 교육자료 변환, AI 활용 및 교육용 공개를 승인해요.'}</span>
            </label>
            {provider === 'notion' && (
              <label className="check-line" style={{ marginTop: '10px' }}>
                <input type="checkbox" name="educationApproved" />
                <span>이 페이지를 과제 제작, AI 검토 및 승인된 교육 자료 공개에 사용해도 돼요.</span>
              </label>
            )}
            <div className="modal-actions">
              <Button type="submit" icon={null} disabled={busy}>완료</Button>
            </div>
          </form>
        )}
      </div>
    );
  }

  if (route.view === 'probe') {
    const connection = connections.find((c) => c.id === route.connectionId);
    return (
      <div className="modal-body" data-react-modal="true" aria-busy={busy}>
        <ModalHeader title="업무앱 연결 확인" onClose={closeModal} />
        <p>자료 읽기와 실습 읽기를 각각 확인해요.</p>
        {modalError && <p className="error-text" role="alert" style={{ marginTop: '12px' }}>{modalError}</p>}
        {connection?.provider === 'slack' ? (
          <div className="notice info">
            <strong>메시지 발송도 확인할까요?</strong>
            <p>선택하면 교육 공간에 확인 메시지 1개를 보내요. 원본 프로젝트에는 보내지 않아요.</p>
          </div>
        ) : connection?.provider === 'teams' && setup.teamsPilot === true ? (
          <div className="notice info">여기서는 승인된 채널의 읽기를 확인해요. 교육용 카드 발송과 인계는 Teams 파일럿에서 확인해요.</div>
        ) : (
          <div className="notice info">이 연결은 자료 읽기 전용이에요. 승인된 위치의 원문을 읽을 수 있는지 확인해요.</div>
        )}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const fields = Object.fromEntries(new FormData(event.currentTarget));
            void runAction(async () => {
              await ctx.post(`/api/connections/${encodeURIComponent(route.connectionId)}/probe`, {
                verifyPosting: Boolean(fields.verifyPosting),
              });
              await syncOverview();
              setRoute({ view: 'settings' });
              ctx.showToast('연결 확인 결과를 갱신했어요.');
            });
          }}
        >
          {connection?.provider === 'slack' && (
            <label className="check-line">
              <input type="checkbox" name="verifyPosting" />
              <span>교육용 공간에 연결 확인 메시지를 보내요.</span>
            </label>
          )}
          <div className="modal-actions">
            <Button variant="ghost" color="neutral" size="medium" icon={null} disabled={busy} onClick={() => setRoute({ view: 'settings' })}>
              취소
            </Button>
            <Button type="submit" icon={null} disabled={busy}>연결 확인</Button>
          </div>
        </form>
      </div>
    );
  }

  if (route.view === 'agent-ai') {
    return (
      <div className="modal-body" data-react-modal="true" aria-busy={busy}>
        <ModalHeader title="정식 OJT AI 모델" onClose={closeModal} />
        <p>정식 과정의 초안 제작, Slack 사수·검토자 피드백, 자동 인계 판정에 사용해요. 연결별 AI 활용 승인도 별도로 확인합니다.</p>
        {modalError && <p className="error-text" role="alert" style={{ marginTop: '12px' }}>{modalError}</p>}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const fields = Object.fromEntries(new FormData(event.currentTarget));
            void runAction(async () => {
              const result = await ctx.post('/api/ai/provider', {
                provider: fields.provider,
                approved: Boolean(fields.approved),
              });
              await syncOverview();
              setRoute({ view: 'settings' });
              ctx.showToast(result.configured ? '정식 OJT에 사용할 AI 모델을 저장했어요.' : '모델 선택을 저장했어요. 키 등록을 확인해 주세요.');
            });
          }}
        >
          <div className="field" style={{ marginTop: '16px' }}>
            <label htmlFor="agent-ai-provider">모델 공급자</label>
            <select
              id="agent-ai-provider"
              name="provider"
              value={agentProvider}
              onChange={(event) => setAgentProvider(event.target.value)}
            >
              <option value="gemini">Gemini · {setup.mentorConfigured ? '등록된 키 사용 가능' : '키 등록 필요'}</option>
              <option value="openai">OpenAI · 서버 설정 사용</option>
            </select>
          </div>
          <label className="check-line">
            <input type="checkbox" name="approved" required />
            <span>승인된 교육 자료를 선택한 AI 공급자에 보내 처리하는 데 동의해요.</span>
          </label>
          <div className="modal-actions">
            <Button
              variant="ghost"
              color="neutral"
              size="medium"
              icon={null}
              disabled={busy}
              onClick={() => setRoute({ view: 'mentor-settings' })}
            >
              Gemini 키 관리
            </Button>
            <Button type="submit" icon={null} disabled={busy}>설정 저장</Button>
          </div>
        </form>
      </div>
    );
  }

  if (route.view === 'mentor-settings') {
    return (
      <div className="modal-body" data-react-modal="true" aria-busy={busy}>
        <ModalHeader title="사수 AI 연결" onClose={closeModal} />
        <p>{setup.mentorConfigured ? 'Gemini 키가 등록돼 있어요. 입사자 페이지에서 질문으로 동작을 확인하세요.' : '관리자가 한 번 연결하면 입사자는 키 없이 사수 AI를 쓸 수 있어요.'}</p>
        {setup.mentorKeyError && <p className="error-text">저장된 키를 읽을 수 없어요. 키를 다시 등록해 주세요.</p>}
        {modalError && <p className="error-text" role="alert" style={{ marginTop: '12px' }}>{modalError}</p>}
        <p style={{ margin: '12px 0 16px' }}>
          <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio에서 키 발급</a>
          {' · '}
          <a href="/mentor" target="_blank" rel="noopener noreferrer">입사자 화면 열기</a>
        </p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const fields = Object.fromEntries(new FormData(form));
            void runAction(async () => {
              await ctx.post('/api/mentor/key', { key: fields.key });
              form.reset();
              await syncOverview();
              setRoute({ view: 'settings' });
              ctx.showToast('사수 AI 키를 저장했어요.');
            });
          }}
        >
          <div className="field">
            <label htmlFor="managed-gemini-key">Gemini API 키</label>
            <input id="managed-gemini-key" name="key" type="password" required autoComplete="off" spellCheck={false} />
          </div>
          <div className="modal-actions">
            <Button type="submit" icon={null} disabled={busy}>키 저장</Button>
          </div>
        </form>
        {setup.mentorConfigured && (
          <button
            type="button"
            className="text-button"
            disabled={busy}
            onClick={() => void runAction(async () => {
              await ctx.post('/api/mentor/key', { remove: true });
              await syncOverview();
              setRoute({ view: 'settings' });
              ctx.showToast('저장한 Gemini 키를 제거했어요.');
            })}
          >
            저장한 키 제거
          </button>
        )}
      </div>
    );
  }

  return null;
}

let modalRoot = null;
let lastTrigger = null;

export function unmountConnectionModal() {
  if (modalRoot) {
    modalRoot.unmount();
    modalRoot = null;
  }
}

export function openConnectionModal(modalElement, route, options) {
  if (!modalElement) return;
  const trigger = modalElement.getRootNode().activeElement;
  if (!modalElement.open && trigger instanceof HTMLElement) {
    lastTrigger = trigger;
  }
  unmountConnectionModal();
  modalElement.innerHTML = '';
  modalElement.style.maxWidth = '620px';
  modalRoot = createRoot(modalElement);
  modalRoot.render(
    <ConnectionsModal
      initialRoute={route}
      initialCategory={options.category}
      initialData={options.data}
      ctx={{
        embedded: options.embedded,
        api: options.api,
        post: options.post,
        refresh: options.refresh,
        showToast: options.showToast,
        onCategoryChange: options.onCategoryChange,
        onLocationRegistered: options.onLocationRegistered,
        onLogout: options.onLogout && (() => {
          closeConnectionModal(modalElement);
          options.onLogout();
        }),
        closeModal: () => closeConnectionModal(modalElement),
      }}
    />,
  );
  if (!modalElement.open) modalElement.showModal();
}

export function closeConnectionModal(modalElement) {
  unmountConnectionModal();
  if (modalElement?.open) modalElement.close();
  if (lastTrigger) {
    const trigger = lastTrigger.isConnected ? lastTrigger
      : modalElement?.getRootNode().querySelector('[data-action="settings"]');
    trigger?.focus();
    lastTrigger = null;
  }
}

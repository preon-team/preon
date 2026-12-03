const google = 'https://console.cloud.google.com/auth/clients';
const microsoft = 'https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade';
const atlassian = 'https://developer.atlassian.com/console/myapps/';
const naverWorks = 'https://dev.worksmobile.com/';
const hiworks = 'https://developers.hiworks.com/docs';

export const providerSetupLinks = Object.freeze({
  slack: 'https://api.slack.com/apps',
  notion: 'https://www.notion.so/profile/integrations',
  google, gmail: google, 'google-calendar': google,
  graph: microsoft, sharepoint: microsoft, teams: microsoft, planner: microsoft,
  'microsoft-lists': microsoft, 'forms-workbook': microsoft, 'outlook-mail': microsoft, 'outlook-calendar': microsoft,
  dropbox: 'https://www.dropbox.com/developers/apps',
  box: 'https://app.box.com/developers/console',
  typeform: 'https://www.typeform.com/developers/get-started/applications/',
  jira: atlassian, 'jira-service-management': atlassian, confluence: atlassian,
  asana: 'https://app.asana.com/0/my-apps',
  'naver-works-approval': naverWorks, 'naver-works-attendance': naverWorks,
  'hiworks-approval': hiworks, 'hiworks-expense': hiworks,
  dooray: 'https://doorayhelp.oc.nhncloud.com/dooray/hc/notice/140/?lang=ko',
});

export const googleApiSetupLinks = Object.freeze({
  google: 'https://console.cloud.google.com/apis/library/drive.googleapis.com',
  gmail: 'https://console.cloud.google.com/apis/library/gmail.googleapis.com',
  'google-calendar': 'https://console.cloud.google.com/apis/library/calendar-json.googleapis.com',
});

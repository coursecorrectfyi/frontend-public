'use client';

import { CONTACT_EMAIL, OPERATOR_NAME, PRIVACY_EMAIL } from "@/config/content/contact";
import MainLayout from "@/layouts/MainLayout";
import { Container, Divider, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from "@mui/material";

interface Section {
  heading: string;
  paragraphs?: string[];
  table?: { columns: string[]; rows: string[][] };
}

const sections: Section[] = [
  {
    heading: 'Information We Collect',
    paragraphs: [
      'We collect the following information when you use CourseCorrect. The "Why" column gives the purpose and the legal basis we rely on.',
    ],
    table: {
      columns: ['Data', 'How collected', 'Why', 'Retention'],
      rows: [
        ['Email address and user ID', 'Firebase Authentication, when you sign in', 'Your account (needed to provide the service)', 'Until you ask us to delete your account'],
        ['Saved courses and programs', 'Saved by you in the app', 'The saved-courses feature (needed to provide the service)', 'Until you remove them or your account is deleted'],
        ['Pages viewed, searches and clicks', 'Google Analytics, only if you accept analytics cookies. Search text that looks like an email address or phone number is removed before it is sent', 'Improving search and the course catalogue (your consent)', '2 months, then only aggregate reports'],
        ['Cora chat messages', 'Sent through our servers to Google Vertex AI to generate the answer; not stored by us', 'Answering your questions (needed to provide the service)', 'Kept in your browser for 3 days; not kept on our servers'],
        ['Chat usage counters', 'Your user ID or an anonymous session ID, and a keyed hash of your IP address', 'Daily chat limits and abuse prevention (legitimate interests)', '7 days, then daily totals without identifiers'],
        ['Server logs', 'IP address, browser type and the page address requested (which includes search text), recorded by our hosting', 'Security, troubleshooting and aggregate product statistics (legitimate interests)', '30 days'],
        ['Waitlist email', 'The early-access waitlist form (stored in Google Forms)', 'Telling you about CourseCorrect 2.0 early access (your consent)', 'Until you ask us to remove it'],
      ],
    },
  },
  {
    heading: 'Cora Chat',
    paragraphs: [
      'Your messages to Cora pass through our servers to Google\'s Vertex AI service, which generates the answer. We do not store the messages or answers on our servers; we only count how many messages each user or session sends, for the daily limits. Your browser keeps the conversation for 3 days so you can return to it, then deletes it.',
      'Google processes the messages under its data processing terms. We do not use your Cora conversations to train AI models.',
    ],
  },
  {
    heading: 'Service Providers',
    paragraphs: [
      'We use the following providers to run CourseCorrect. They process data on our behalf. We do not sell your personal information.',
    ],
    table: {
      columns: ['Provider', 'Data', 'Purpose'],
      rows: [
        ['Google Cloud (United States)', 'Everything we store, server logs and backups', 'Hosting, database, logs and backups'],
        ['Firebase Authentication (Google)', 'Email address, user ID', 'Sign-in'],
        ['Google Vertex AI', 'Cora chat messages (while generating the answer)', 'Generating Cora\'s answers'],
        ['Google Analytics and Google Tag Manager', 'Usage events, only with your consent', 'Analytics'],
        ['Google Forms', 'Waitlist email addresses', 'The early-access waitlist'],
        ['Hostinger', 'Requests for pages under /blog', 'Hosting our blog'],
      ],
    },
  },
  {
    heading: 'Affiliate Links',
    paragraphs: [
      'Many course links are affiliate links. When you follow one, you go to the course provider through an affiliate network (for example Impact), which may set its own cookies under its own privacy policy. We receive commission reports from the network; we do not record your clicks ourselves.',
    ],
  },
  {
    heading: 'Cookies and Browser Storage',
    paragraphs: [
      'Essential: a session cookie that keeps you signed in, and a cookie that remembers your cookie choice.',
      'Browser storage (stays on your device): an anonymous session ID, your Cora conversation (3 days), chat-limit counters and a notification flag.',
      'Analytics: Google Analytics cookies, set only if you accept them in the cookie notice. Declining has no effect on how the site works. To change your choice later, open coursecorrect.fyi/privacy-policy#cookie-settings.',
    ],
  },
  {
    heading: 'Your Rights',
    paragraphs: [
      'Wherever you live, you can ask us to: give you a copy of your data (in a machine-readable format if you wish); correct it; delete it, including your account; stop processing based on our legitimate interests; and withdraw consent you gave, at any time.',
      `To make a request, email ${PRIVACY_EMAIL} from the address you use with CourseCorrect, with the subject line "Data Request". We respond within 30 days. Deleted data may remain in our encrypted backups for up to 5 weeks before it is overwritten.`,
      'If you are not satisfied with our answer, you can complain to the Office of the Privacy Commissioner of Canada (priv.gc.ca). If you are in the European Union, you can also complain to your local data protection authority; in the United Kingdom, to the Information Commissioner\'s Office.',
    ],
  },
  {
    heading: 'International Transfers',
    paragraphs: [
      'We are based in Canada, and our data is stored on Google Cloud in the United States. Transfers of data from the European Union and the United Kingdom are covered by Google\'s data processing terms, which include the EU Standard Contractual Clauses.',
    ],
  },
  {
    heading: 'Data Security',
    paragraphs: [
      'We take reasonable technical and organisational measures to protect your personal information, including encrypted connections and restricted access to our database. However, no method of transmission over the internet is 100% secure, and we cannot guarantee absolute security.',
    ],
  },
  {
    heading: 'Children\'s Privacy',
    paragraphs: [
      'Our services are not directed to children under 13. We do not knowingly collect personal information from children under 13. If you believe a child has provided us with personal information, please contact us and we will delete it.',
    ],
  },
  {
    heading: 'Changes to This Policy',
    paragraphs: [
      'We may update this Privacy Policy from time to time. Any changes will be posted on this page with an updated date.',
    ],
  },
  {
    heading: 'Who We Are',
    paragraphs: [
      `CourseCorrect is operated by ${OPERATOR_NAME}, a Canadian corporation based in Ontario, which is responsible for your personal information (the "data controller"). CourseCorrect, including its user accounts, is transferred from the previous operating company to ${OPERATOR_NAME} effective December 1, 2026; your information continues to be used only as described in this policy.`,
      `Privacy questions and data requests: ${PRIVACY_EMAIL}. Anything else: ${CONTACT_EMAIL}.`,
    ],
  },
];

export default function Privacy() {
  return (
    <MainLayout>
      <Container
        maxWidth="md"
        sx={{
          display: 'flex',
          flexDirection: 'column',
          minHeight: 'calc(100vh - 60px)',
          gap: 6,
          py: 8,
        }}
      >
        <Container sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Typography variant="h4">Privacy Policy</Typography>
          <Typography variant="body2">
            At CourseCorrect, we value your privacy and are committed to protecting your personal information. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you visit coursecorrect.fyi or use our services.
          </Typography>
        </Container>

        <Container sx={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {sections.map((section, i) => (
            <Container
              key={i}
              sx={{ display: 'flex', flexDirection: 'column', gap: 2, px: '0 !important' }}
            >
              <Typography variant="h6">{section.heading}</Typography>

              {section.paragraphs?.map((p, j) => (
                <Typography key={j} variant="body2" sx={{ whiteSpace: 'pre-line' }}>
                  {p}
                </Typography>
              ))}

              {section.table && (
                <TableContainer component={Paper} variant="outlined" sx={{ mt: 1 }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        {section.table.columns.map((col) => (
                          <TableCell key={col} sx={{ fontWeight: 600 }}>{col}</TableCell>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {section.table.rows.map((row, r) => (
                        <TableRow key={r}>
                          {row.map((cell, c) => (
                            <TableCell key={c}>
                              <Typography variant="body2">{cell}</Typography>
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Container>
          ))}
        </Container>

        <Divider />

        <Container>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Last updated: November 28, 2026
          </Typography>
        </Container>
      </Container>
    </MainLayout>
  );
}

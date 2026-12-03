// Edit your personal details here — they are used across the whole site.
export const SITE = {
  name: 'Senthil Muthiah',
  title: 'Senthil Muthiah — Healthcare software developer',
  description:
    'Java developer and consultant building EMR, PMS, LIS and revenue cycle systems for US healthcare.',
  email: 'vbsenthilinnet@gmail.com',
  linkedin: 'https://www.linkedin.com/in/senthil-muthiah-16693857/',
  youtube: 'https://www.youtube.com/c/SenthilMuthiah',
  oldBlog: 'https://emrpms.blogspot.com/',
  product: 'https://eclaimpilot.com/',
  ediEngine: 'https://app.nagataediservice.com/', // HIPAA X12 EDI parser & generator — top nav link
  location: 'Bengaluru, India',
  years: '20', // healthcare IT since 2005
  photo: '/images/senthil.jpg', // e.g. '/images/senthil.jpg' — leave empty to show a placeholder
};

// eClaimPilot — shown on the home page ("My RCM platform") and under every blog post.
export const PRODUCT = {
  name: 'eClaimPilot',
  url: SITE.product, // leave empty to hide the "Learn more" button
  demo: 'https://calendar.app.google/HnHyBBLnUB5Htd9H7', // "Book a demo" button; leave empty to hide
  demoEmbed: 'https://calendar.google.com/calendar/appointments/schedules/AcZssZ23jUXsvTUVhSxX4oQjj271dyezzMGWSa5abGf_5Fqp-_rRtKb3WxY8hzqm4WdlCZVv5t71b1RP?gv=true', // Google Calendar appointment "Website embed" URL — shows the calendar inside senthilmuthiah.com/demo
  summary:
    'A revenue cycle management platform for US medical billing companies — claim submission (837), payment posting (835), real-time eligibility and denial management in one place.',
  status: 'Ready to use today. Book a 30-minute demo and I will walk you through it myself.',
  blogFooter:
    "I built eClaimPilot, an RCM platform for medical billing companies — and it's ready to use today. If the problems in this post sound familiar,",
  blogFooterLink: "book a demo.",
};

// "Ask me" box + public comments under every blog post.
export const COMMENTS = {
  // Public comments, stored in your own Cloudflare D1 database. Set to false to hide them.
  // Moderate at https://senthilmuthiah.com/api/comments/admin
  enabled: true,
  askTitle: 'Stuck on this at work?',
  askText:
    'Send me your question — a rejected claim, an odd 835, a payer that behaves differently. I reply to every message myself.',
  phiNote:
    'Please do not post patient names, member IDs, dates of birth or real claim data. Use dummy values. Comments are reviewed before they appear.',
};

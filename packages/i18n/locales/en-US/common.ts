export const enUS = {
  common: { loading: "Loading…", retry: "Try again", cancel: "Cancel", save: "Save", signOut: "Sign out", more: "More", actions: "Actions", close: "Close", empty: "There are no results." },
  auth: {
    signOut: { title: "Are you sure you want to sign out?", body: "You can cancel to stay signed in." },
    restoreUnavailable: { title: "We couldn't restore your session", body: "Check your connection and try again. You don't need to sign out.", retry: "Try again" },
    email: "Email", password: "Password", signIn: "Sign in", register: "Create my account", forgotPassword: "Forgot your password?",
    signInTitle: "Sign in to DOne", signInIntro: "Pick up your invitation or your services where you left them.",
    registerTitle: "Create your account", registerIntro: "Tell us who you are and what you will do. It takes two minutes.",
    recoverTitle: "Reset your password", recoverIntro: "Type your account's email and we will send you a 6-digit code to choose a new password.",
    recoverSend: "Send code", recoverSent: "All set. If there is an account with that email, we sent a link that expires in 30 minutes. Check your spam folder too.",
    signingIn: "Signing in…", creating: "Creating your account…",
    backToSignIn: "Back to sign in", noAccount: "No account yet?", haveAccount: "Already have an account?",
    role: "What will you do on DOne?", roleHost: "I am organizing a celebration", roleHostHint: "I create my invitation and see who is coming.", roleProvider: "I offer services", roleProviderHint: "I get requests from people who organize.", rolePlanner: "I help organize", rolePlannerHint: "I offer event planning as a professional service: I appear in the marketplace and run my clients' events.", rolePlannerNotice: "Your profile in “Wedding & event planners” is reviewed by the DOne team before it appears in the marketplace and gets quote requests.", organizerProviderReview: "For now the DOne team turns on event planning profiles. Write to us and we will let you know when yours is ready:",
    sectionRole: "What you will do", sectionAbout: "About you", sectionAccess: "Your sign-in", givenName: "First name", familyName: "Last name", phone: "Mobile phone", phoneHint: "We use it for important notices.", city: "City", cityOther: "Another city", cityOtherLabel: "Which city are you in?", organizationPlanner: "Company or team name", organizationPlannerHint: "This is how people who add you to their celebrations will see you.", passwordConfirmation: "Repeat the password", marketingOptIn: "Send me news and tips by email (optional).",
    passwordHint: "At least 12 characters. A phrase you will remember works.", showPassword: "Show password", hidePassword: "Hide password", passwordsMatch: "The passwords match.", brandPitch: "Invite today. Tomorrow you know who is coming.", brandBody: "Your guests answer in one tap, no account needed. You see the list up to date.",
    sessionEnded: "Your session ended. Sign in again to continue.",
    reset: { title: "Choose a new password", intro: "Saving it signs you out everywhere, including other devices.", newPassword: "New password", submit: "Save password", busy: "Saving…", doneTitle: "Your password changed", doneBody: "We signed you out everywhere. Sign in with the new password.", goSignIn: "Go to sign in", linkInvalidTitle: "This link no longer works", linkInvalidBody: "You may have used it already, more than half an hour may have passed, or you asked for a newer one. Reset your password again from the start.", requestNew: "Reset my password" },
    verify: { title: "Confirming your email", checking: "One moment, we are confirming your email…", doneTitle: "Email confirmed", doneBody: "Thanks. Now we know this email is yours.", continue: "Continue", failedBody: "We could not confirm it right now. Check your connection and try again.", linkInvalidTitle: "This link no longer works", linkInvalidBody: "You may have used it already or it expired (it lasts 24 hours). Sign in and we will offer you a new one.", linkInvalidSignedIn: "You may have used it already or it expired (it lasts 24 hours). If your email is still unconfirmed, we will send you a new one.", resend: "Send a new link", resent: "Done. If your email was not confirmed yet, a new link will arrive in a few minutes." },
    signup: {
      progress: "Your sign-up", step: "Step {{step}} of 4", back: "Back", next: "Next",
      stepLabels: { email: "Your email", account: "Your account", contact: "How to reach you", access: "Your sign-in" },
      email: { title: "Let's start with your email", intro: "We send you a 6-digit code to check the email is yours.", send: "Send code", sending: "Sending…" },
      code: { title: "Check your email", intro: "If the email is valid, we sent you a 6-digit code. Type it here.", forEmail: "Email: {{email}}", label: "6-digit code", verify: "Verify code", verifying: "Verifying…", invalid: "Wrong or expired code. Ask for a new one.", resend: "Send another code", resendIn: "Send another code in {{seconds}} s", resent: "Done. If the email is valid, we sent you another code.", change: "Change the email", proofExpired: "The email check expired. Ask for a new code to continue." },
      haveAccount: "I already have an account, sign in",
      account: { title: "Tell us who you are", intro: "Choose how you will use DOne and tell us your name." },
      contact: { title: "How can we reach you?", intro: "We only ask for your mobile phone and your city." },
      access: { title: "Create your password", intro: "This is the last step. You will use it to sign in next time." },
      verified: "Email verified"
    },
    recovery: {
      codeTitle: "Check your email", codeIntro: "If there is an account with {{email}}, we sent a 6-digit code. It expires in 10 minutes.",
      codeLabel: "6-digit code", verify: "Verify code", verifying: "Verifying…", invalid: "The code is wrong or expired. Check it or ask for a new one.",
      resend: "Ask for another code", resendIn: "Ask for another code in {{seconds}} s", resent: "If there is an account with that email, we sent a new code. Use the latest one you get.",
      locked: "You tried the code too many times. Ask for a new one to continue.", spam: "Not arriving? Check your spam or promotions folder.", change: "Change the email",
      newTitle: "Choose a new password", newIntro: "When you save it you are signed in here and we sign you out on your other devices.",
      newPassword: "New password", confirm: "Repeat the new password", submit: "Save and sign in", busy: "Saving…",
      expired: "Too much time passed since you verified the code. Start again and we will send another one.", expiredTitle: "The code no longer works", startOver: "Start again"
    },
    consent: { sentence: "I accept the [terms] and the [privacy].", openTerms: "Open the Terms of use", openPrivacy: "Open the Privacy policy" },
    resend: { soon: "You can ask for another code in {{seconds}} seconds.", ready: "You can ask for another code now." },
    device: {
      title: "Confirm it's you", intro: "You signed in from a new device. We sent a 6-digit code to {{email}}.",
      label: "6-digit code", verify: "Confirm and sign in", verifying: "Confirming…", invalid: "The code is wrong or expired. Check it or ask for a new one.",
      remember: "Remember this device", rememberHint: "We won't ask for the code again here. Leave it off on a shared computer.",
      resend: "Send another code", resendIn: "Send another code in {{seconds}} s", resent: "We sent you a new code. The previous one no longer works.",
      change: "Use another account", locked: "You tried the code too many times. Ask for a new one to continue.",
      notYou: "If this wasn't you, change your password"
    },
    emailCode: {
      title: "Verify your email", intro: "To publish and send your invitation we need to check that your account email is yours. You can keep building it meanwhile.",
      send: "Send code", sending: "Sending…", sentTo: "We sent you a 6-digit code. Type it here.", label: "6-digit code", verify: "Verify and continue", verifying: "Verifying…",
      invalid: "The code is wrong or expired. Check it or ask for a new one.", verifyFailed: "We could not verify the code. Check your connection and try again.", sessionFailed: "Your email is verified, but we could not renew your session. Sign out and back in to publish.", resend: "Send another code", resendIn: "Send another code in {{seconds}} s", resent: "We sent you a new code.",
      later: "Not now", done: "Email verified", failed: "We could not send the code. Try again in a moment."
    },
    validation: { invalidCode: "Type the 6 digits of the code.", invalidPhone: "Check the phone: digits are missing or there are too many.", passwordMismatch: "The passwords do not match.", required: "This is missing.", invalidEmail: "Check the email: it should look like name@mail.com.", passwordShort: "Use at least 12 characters. A short phrase works well.", passwordBytes: "That password is too long. Try a shorter one.", passwordLong: "Use at most 128 characters.", passwordRule: "That password breaks the rule: 12 to 128 characters. Try another phrase.", tooLong: "That is too long.", linkInvalid: "This link no longer works." },
    failure: { invalidCredentials: "That email and password do not match. Check them or reset your password.", emailTaken: "We could not create the account with those details. Try another email, or sign in if you already have an account.", validation: "Some details are not valid. Check the marked fields.", offline: "No connection right now. Check your internet and try again.", unavailable: "Accounts are not responding right now. Try again in a few minutes.", unknown: "Something did not go as expected. Try again.", forbidden: "This account cannot do that. If you think this is a mistake, write to us.", rateLimited: "There were a lot of attempts. You can try again in {{seconds}} s.", rateLimitedNoWait: "There were a lot of attempts. Wait a moment and try again." },
    guard: { checking: "Opening your space…", forbiddenTitle: "This section belongs to another account", forbiddenBody: "This account cannot open it. Sign in with the right one or go back to your space.", goHome: "Go to my space", noRole: "Your account has no role yet. Whoever manages DOne can assign one.", partnerRequest: "Do you run an events business? Apply to become a partner" }
  },
  connection: {
    offline: "No connection", server: "DOne is not responding", slow: "Updating", withTime: "{{state}} · data from {{time}}", withDate: "{{state}} · data from {{time}}", back: "Connection restored. Your data is up to date.",
    needed: {
      offline: { title: "You need a connection for this", changes: "Without internet you can see your celebrations, guests and gifts. Changes can be made once the connection is back.", guest: "Each guest's details need a connection to open. Without internet you can see the list with their answers." },
      server: { title: "DOne is not responding right now", changes: "Meanwhile you can see your celebrations, guests and gifts. Changes can be made once DOne responds again.", guest: "Each guest's details open once DOne responds again. Meanwhile you can see the list with their answers." }
    }
  },
  errorBoundary: { title: "This part could not be shown", body: "Something failed while opening this screen. Your data is safe. Try again or go back to the start.", retry: "Try again", home: "Go to the start" },
  notFound: { title: "This page does not exist", intro: "The link may be incomplete. Go back to the start and we will pick up from there.", home: "Go to the start" },
  language: { label: "Language", "es-BO": "Español", "en-US": "English", "pt-BR": "Português" },
  invitation: {
    title: "Open your invitation", body: "This link is meant for the DOne app. If you have it installed, open it from here; otherwise you can continue in the browser.", openApp: "Open in the DOne app",
    pendingTitle: "This link uses an older format", pendingBody: "The celebration name is missing from the link. Ask whoever invited you to send the updated link, or open it from the DOne app, which can resolve it.", appTitle: "Opening your invitation", appBody: "This link uses an older format and does not say which celebration it belongs to. Ask whoever invited you for the updated link.", invalidTitle: "This link does not open", invalidBody: "A piece of it may be missing, or it may have expired. Ask whoever invited you for a new one.", home: "Go to the home page"
  },
  stubs: { host: { title: "Host dashboard", description: "Manage your celebration from one place." }, provider: { title: "Provider portal", description: "Review and answer your requests." }, guest: { title: "Your invitation", description: "Confirm your attendance and see the details." } },
  ui: {
    partnerDisclaimer: "Sponsored link: opening it takes you out of DOne. DOne connects you, but does not provide or guarantee the provider's service.", action: "Action", loading: "Loading…", empty: "No information available.", genericError: "The action could not be completed.", close: "Close", emptyTable: "No records.", chooseFile: "Choose file", dismiss: "Dismiss notice", moreOptions: "More options", searchPlaceholder: "Search", searchNoResults: "No results",
    formatLocale: "en-US", datePlaceholder: "Choose a date", datePreviousMonth: "Previous month", dateNextMonth: "Next month", dateToday: "Today", dateClear: "Clear date", timePlaceholder: "Choose a time", timeAm: "AM", timePm: "PM", timeHour: "Hour", timeMinute: "Minutes", timePeriod: "AM or PM", timeDone: "Done", timeClear: "Clear", confirmChange: "Confirm change", cancel: "Cancel",
    catalogTitle: "Component catalog", catalogIntro: "Each block is a state. Same tokens in light and dark.", catalogActions: "Actions", catalogState: "State:", catalogSave: "Save", catalogBlocked: "Blocked",
    catalogOpenDialog: "Open dialog", catalogOpenPanel: "Open panel", catalogName: "Name", catalogNamePlaceholder: "Type your name", catalogNameError: "Type your full name.", catalogOption: "Option", catalogOptionOne: "Option one", catalogOptionTwo: "Option two", catalogOptionError: "Choose an option.",
    catalogTerms: "I accept the terms", catalogTermsError: "You must accept.", catalogDate: "Date", catalogAttachment: "Attachment", catalogCard: "Card content", catalogRowName: "Invitation", catalogRowStatus: "Active", catalogColName: "Name", catalogColStatus: "Status",
    catalogPanel: "Panel", catalogPanelBody: "Panel content.", catalogDialog: "Confirmation", catalogDialogBody: "Review this action before continuing.", catalogDone: "Action completed"
  },
  errors: { unauthorized: "Your session has expired.", signInAgain: "Sign in again", forbidden: "You do not have permission to perform this action.", conflict: "This resource changed. Refresh and try again.", validation: "Check the information you entered.", tooMany: "Too many requests. Wait a moment and try again.", tooManyWait: "Too many requests. Wait {{seconds}} s and try again." },
  org: {
    nav: "Organizations", title: "Organizations", intro: "Group your team to share celebrations.",
    createTitle: "New organization", nameLabel: "Organization name", nameHelp: "Up to 120 characters.", create: "Create organization", creating: "Creating…", created: "Organization created.",
    plannerOnly: "Only event planner accounts can create organizations.",
    listTitle: "Your organizations", empty: "You do not belong to any organization yet.", open: "View {{name}}", owner: "Owner", retry: "Retry",
    membersTitle: "Members of {{name}}", noMembers: "No members yet.", memberHost: "Host", memberPlanner: "Event planner", memberYou: "You", memberNoEmail: "Person without a visible email",
    addTitle: "Invite someone", emailLabel: "Their email", emailHelp: "They get an invitation by email and join only if they accept. If they have no account yet, they can create one from the email.", roleLabel: "Role in the organization", add: "Send invitation", adding: "Sending…", added: "Invitation sent to {{email}}. They join once they accept.",
    ownerOnly: "Only the owner can invite people.",
    pendingTitle: "Pending invitations", pendingEmpty: "No pending invitations.", pendingRole: "{{role}} · expires {{date}}", revoke: "Withdraw", revoking: "Withdrawing…", revokeLabel: "Withdraw the invitation to {{email}}", revoked: "Invitation withdrawn. The link no longer works.",
    myInvitations: "See the invitations I received",
    validation: { nameRequired: "Enter a name for the organization.", nameTooLong: "The name can have up to 120 characters.", emailRequired: "Enter their email.", emailInvalid: "Enter a valid email, for example name@mail.com." },
    errors: { notFound: "We could not find this organization. Refresh the list and try again.", conflict: "We could not invite them: that person is already a member, or the organization has too many pending invitations. Withdraw some and try again.", forbidden: "You do not have permission for this action in this organization.", revokeGone: "That invitation was no longer pending. We refreshed the list." },
    inbox: {
      title: "Invitations", intro: "Organizations that invited you appear here. You only join if you accept.", empty: "You have no pending invitations.",
      unverified: "Verify your email to see your invitations here. Meanwhile, you can answer from the link we emailed you.",
      card: "{{organization}} invites you as {{role}}.", expires: "Expires {{date}}.",
      fromLinkTitle: "You were invited to an organization", fromLinkBody: "Accept to join the team, or decline the invitation.",
      accept: "Accept", accepting: "Accepting…", decline: "Decline", declining: "Declining…",
      acceptLabel: "Accept the invitation from {{organization}}", declineLabel: "Decline the invitation from {{organization}}", thisOrganization: "this organization",
      confirmDeclineTitle: "Decline the invitation?", confirmDeclineBody: "You will not be able to accept it later. If you change your mind, ask for a new invitation.",
      accepted: "Done, you are part of the team.", declined: "You declined the invitation.", goToTeams: "See my organizations",
      errors: { notFound: "This invitation is no longer available: it expired, was already answered or is for another account. Sign in with the invited email's account.", forbidden: "To answer, open the link in the invitation email or verify your email.", conflict: "You already belong to this organization." }
    }
  },
  phoneField: { country: "Country code" },
  places: {
    country: "Country", city: "City", cityNone: "No city", cityOther: "Other city", cityOtherLabel: "Type your city", cityOtherPlaceholder: "For example, Vallegrande",
    countries: { BO: "Bolivia", AR: "Argentina", BR: "Brazil", CL: "Chile", CO: "Colombia", EC: "Ecuador", PY: "Paraguay", PE: "Peru", UY: "Uruguay", VE: "Venezuela", MX: "Mexico", US: "United States", ES: "Spain" }
  },
  theme: {
    title: "Appearance", label: "App theme", darkMode: "Dark mode", system: "System", light: "Light", dark: "Dark",
    help: "\"System\" follows your device. The invitation your guests see does not change."
  }
} as const;

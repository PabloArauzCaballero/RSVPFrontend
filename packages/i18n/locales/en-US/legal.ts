import type { DeepStrings } from "../types.js";
import type { legalEsBO } from "../es-BO/legal.js";

/**
 * B6 / L5 · English version of the legal texts. The Spanish text (es-BO) is the reference; this one mirrors it key by key.
 * Missing legal details stay as the same bracketed Spanish markers ([RAZÓN SOCIAL], [NIT]…) so one search finds them in both.
 */
export const legalEnUS: DeepStrings<typeof legalEsBO> = {
  version: "2026-12-06",
  effectiveDate: "December 6, 2026",
  updated: "Version {{version}} · In effect since {{date}}",
  contents: "On this page",
  backToTop: "Back to contents",
  back: "Back",
  links: { privacy: "Privacy policy", terms: "Terms of use" },
  privacy: {
    title: "Privacy policy",
    description: "What data DOne handles when you create an invitation, reply to one or list your services: why, who it is shared with, how long it is kept and how to exercise your rights.",
    lead: "DOne helps you create digital invitations and know who is coming to your celebration. To do that we need some data about you and your guests. Here we explain which data, what we use it for and what you can do about it, with no fine print.",
    sections: {
      summary: {
        heading: "In short",
        body: "- We only ask for the data the service needs to work.\n- We do not sell your data or use it for advertising. DOne has no ads and no third-party trackers.\n- Guests' contact details, names and notes are stored encrypted.\n- Our servers are in France, inside the European Union.\n- You can delete your account at any time from the app. When you do, we delete your celebrations and their guests.\n- For any question or request, write to privacidad@doneapp.events."
      },
      controller: {
        heading: "Who is responsible",
        body: "The controller of your data is [RAZÓN SOCIAL], tax ID (NIT) [NIT], with registered address at [DOMICILIO], Bolivia. It is the company that runs DOne on the web (doneapp.events) and in the iOS and Android apps.\n\nFor anything about your personal data, write to privacidad@doneapp.events."
      },
      roles: {
        heading: "Who decides about each piece of data",
        body: "Three kinds of people take part in DOne, and their roles differ:\n\n- Host: whoever creates the celebration (including the organizers the host gives access to). DOne is responsible for the data in the host's account.\n- Guest: whoever receives the invitation and replies. The host decides whom to invite and what the list is for; DOne stores and processes that data on the host's behalf and only to provide the service.\n- Provider: a business that lists its services or products in the DOne directory. DOne is responsible for the data in its account and listing.\n\nIf you are a guest and want to know why you were contacted, your host is the first person to ask. You can also write to us and we will help."
      },
      data: {
        heading: "What data we collect",
        body: "### If you create an account (hosts and organizers)\n- First and last name, email, phone, country, city, language and time zone.\n- Your password, which we never store as is: we only keep an irreversible fingerprint (bcrypt).\n- The version of these texts you accepted and when, and whether you agreed to receive news.\n- The celebrations you create: type, date, venue, texts, photos, music, design and the gift list.\n- The devices you chose to trust and the verification codes we send you (stored as a fingerprint and for a few minutes).\n\n### If you are a guest\n- Name and a way to reach you (email or phone), entered by the host or by you when you reply.\n- Your reply, the number of companions and the language you viewed the invitation in.\n- Whatever you choose to write: dietary or health notes (for example, an allergy) and a message for the host. They are never required: write only what you want to share.\n- How your consent was recorded: whether the host added you (by hand or with a file) or you replied yourself on the public form, and when.\n- If you reserve a gift from the list: which gift and how many units. DOne does not charge or process payments.\n\n### If you are a provider\n- Business and contact details: trade name, phone, city, services, products, prices and photos.\n- To verify your business: legal name, tax ID, address, the representative's name and ID card number, bank account and the documents you upload. The ID card number and the bank account are stored encrypted.\n- The quotes and enquiries you receive, with the details the person contacting you writes.\n\n### Technical data\n- When you use the app or the website, our server receives your IP address and details about your browser or device. We use them to limit abuse (for example, too many attempts from one network) and do not store them in a database.\n- If you turn on notifications on your phone, we store an identifier for your installation and the system's notification code, encrypted.\n- When someone taps a link to a provider, we record the click without the IP or the browser: we keep a pseudonymous fingerprint of those two, the device type, city, language and the page it came from. We never record who the guest is.\n- If you report an invitation for inappropriate content, we keep a fingerprint of your IP (not the IP) to prevent repeated reports.\n\n### What we do not collect\n- We do not store your location. Only the map point the host confirms as the event venue is saved.\n- We do not read your contacts or the rest of your photo library.\n- We do not ask for card or payment details.\n- Photos you upload are processed to remove hidden data (such as the camera's GPS location)."
      },
      purposes: {
        heading: "What we use it for and on what basis",
        body: "Each use has a reason that allows it. In Bolivia we rely on your consent, on the contract you accept when you sign up and on legal obligations; for guests abroad we also follow the legal bases of the European General Data Protection Regulation (GDPR).\n\n- Creating and managing your account, publishing your invitation and showing you who replied. Basis: the terms of use you accept.\n- Letting your guests receive the invitation, reply and reserve gifts. Basis: the host's instructions and, when the guest replies directly, the guest's consent.\n- Sending you the messages the service needs: verifying your email, recovering your password, telling you about a new reply or emailing the invitation. Basis: the contract.\n- Sending you DOne news, only if you agreed. Basis: your consent, which you can withdraw at any time.\n- Showing your provider listing, verifying your business and passing quotes on to you. Basis: the contract with the provider.\n- Counting clicks to providers to show them statistics and bill them under their agreement. Basis: the contract with the provider and our legitimate interest, without identifying the guest.\n- Protecting the service, preventing fraud and abuse, and moderating reported content. Basis: our legitimate interest in keeping DOne safe.\n- Meeting legal obligations and answering authorities. Basis: legal obligation.\n\nWe do not make automated decisions with legal effects on you, and we do not build advertising profiles."
      },
      sharing: {
        heading: "Who we share it with",
        body: "We do not sell or rent personal data. Only these people and companies receive it, and only what is needed:\n\n### Within DOne\n- The host and the organizers the host authorizes see their guests and replies.\n- The host can use a guest's phone number to write to them from the host's own WhatsApp with the personal link to their invitation: DOne builds the WhatsApp link with the message, but does not send it or read the conversation; the host sends it from their own WhatsApp.\n- If the host published a contact phone number on the invitation, the guest can tap «Write on WhatsApp» to write to them: DOne opens a WhatsApp chat with that number and a greeting with the invitation's title, which the guest can change; DOne does not send that message, store it or record that the button was tapped.\n- Anyone with an invitation's link sees what the host published in it, including the place marked on the map.\n- If you ask a provider for a quote, the provider receives what you write in that request.\n\n### Companies that provide services to us\n- Contabo (Germany): hosts our servers and databases in a data center in France.\n- Backblaze or Cloudflare (United States), whichever we use for off-site backups: keeps a daily copy of the databases, the photos and the providers' verification documents outside Contabo, so the service can be restored after a disaster. The database copy is encrypted with a key only we hold. Photos and documents are protected by that provider's encryption at rest, whose key the provider manages.\n- Resend (United States): sends the service's emails (verification, password recovery, invitations and notices). It receives the email address and the message content.\n- Expo (United States), Apple and Google: deliver notifications to your phone if you turned them on. They receive the notification code and the text of the notice.\n- OpenStreetMap (OpenStreetMap Foundation, United Kingdom): when a host searches for an address, our server looks it up in its Nominatim search without sending who is searching; do not type personal data in that search. When you tap «Show map», your browser or the app downloads maps from its servers, which receive your IP. In the invitation editor, the map of the marked place opens on its own, so the host's device downloads it without tapping «Show map».\n- Google Fonts (Google, United States): the website and the invitation designs load typefaces from Google, which receives your IP and browser details.\n- YouTube, Vimeo or Spotify: only if the invitation has a video or song from those sites and you tap to play it. We let you know before you tap; until then nothing is loaded.\n- Cloudflare (United States): when enabled, an anti-spam check on the public quote forms, which receives your IP and browser details.\n\n### Automatic translation\nWhen an invitation is translated into another language, the translation is done by an open-source engine installed on our own server. The texts are not sent to outside translation companies.\n\n### Other cases\n- Bolivian authorities, when a law or a court order requires it, and only what they ask for.\n- If DOne is sold or merges with another company, your data will pass to the new controller with the same safeguards, and we will tell you beforehand."
      },
      transfers: {
        heading: "International transfers",
        body: "Our servers are in France, so your data leaves Bolivia to be stored there. Some of the services in the previous section (email, notifications, typefaces and the anti-spam check) are in the United States, and the off-site backup provider is a United States company.\n\nWe work with companies whose terms require them to protect the data and to use it only to provide their service to us. For people in the European Union, those providers offer the standard contractual clauses approved by the European Commission for this kind of transfer.\n\nBy accepting this policy you consent to these transfers, which DOne needs in order to work."
      },
      retention: {
        heading: "How long we keep it",
        body: "- Your account: for as long as it exists. If you delete it, we delete your celebrations, their guests, photos and history across all our services.\n- Celebrations: deleted automatically 12 months after the event date, with their guests, replies and gift list. The host can delete them sooner.\n- A guest's data: until the celebration is deleted or until the host or the guest asks for it to be deleted. When a guest is deleted, their name and contact are replaced and their notes removed.\n- Backups: made every day, on our server and at the off-site backup provider, and kept for at most 90 days. What you delete disappears from them when they expire.\n- Sessions: access lasts 15 minutes and is renewed for up to 30 days. A trusted device is remembered for 60 days after its last use and never more than 180.\n- Codes and links: email codes expire in 10 minutes, the password change link in 30 minutes and the email verification link in 24 hours.\n- Your account's security records: 180 days.\n- Address searches: we keep the answer for 30 days, identified only by a fingerprint of the searched text.\n- Clicks to providers: as long as needed for each provider's statistics and billing. If the celebration a click came from is deleted, the link to it is removed.\n- Provider verification data: while the provider's account exists and, afterwards, for as long as commercial and tax rules require.\n\nThese periods may be adjusted after the legal review; if they change, we will say so here."
      },
      rights: {
        heading: "Your rights and how to exercise them",
        body: "Bolivia's Political Constitution recognizes your right to privacy (article 21) and to know, correct and delete the data kept about you (privacy protection action, article 130). At DOne you can ask us for:\n\n- Access: to know what data we hold about you and get a copy.\n- Correction: to fix wrong or incomplete data. You can change much of it yourself in your profile.\n- Deletion: to erase your data. You can delete your account from the app, under Profile.\n- Objection and withdrawal of consent: to stop receiving news or ask us to stop using a piece of data. Every invitation email has an unsubscribe link.\n- Portability: to receive your data in a format you can take to another service.\n\n### How to ask\nWrite to privacidad@doneapp.events from your account's email, or tell us which invitation it is about if you are a guest. If we cannot confirm it is you, we will ask for one more detail, never more than needed. We will answer within 15 business days at most, free of charge.\n\nIf you are a guest, you can also ask your host to remove you from their list.\n\nIf you are not satisfied with our answer, you can go to the Bolivian courts through the privacy protection action. If you live in the European Union, you can also complain to your country's data protection authority."
      },
      minors: {
        heading: "Minors",
        body: "You must be at least 18 years old to create a DOne account. DOne is not aimed at children or teenagers.\n\nAn invitation may include minors as guests (for example, at a children's birthday party). In that case the host must have permission from their parents or guardians to add their data and should add only what is essential, such as the name.\n\nIf you believe we hold a minor's data without that permission, write to privacidad@doneapp.events and we will delete it."
      },
      security: {
        heading: "How we protect your data",
        body: "- Every connection with DOne is encrypted (HTTPS).\n- Guests' names, contacts, notes and messages, account names and phone numbers, notification codes and sensitive provider data are stored encrypted (AES-256).\n- Passwords and verification codes are stored as irreversible fingerprints.\n- We limit sign-in attempts and repeated requests from the same network.\n- Technical logs hide emails, phone numbers, names and notes.\n- Only staff who need it to run the service can access the data.\n\nNo system is infallible. If a security incident puts your data at risk, we will tell you without delay what happened and what you can do."
      },
      cookies: {
        heading: "Cookies and storage on your device",
        body: "DOne does not use advertising or analytics cookies. It only stores on your browser or phone what it needs to work:\n\n- Session: the secure «rsvp_refresh» cookie (httpOnly) keeps you signed in on the web for up to 30 days. In the app, the session is kept in the phone's secure storage.\n- Trusted device: if you choose to have this device remembered, the secure «rsvp_device» cookie (httpOnly) saves you a code at every sign-in. It lasts 60 days after its last use and never more than 180.\n- Language: the «rsvp-lang» cookie remembers the public site's language for one year.\n- Preferences: the language and the light or dark theme you chose.\n- Guest access: the credential of your invitation link, only while the tab is open.\n- Gifts: a local reminder of the gifts you went to look at in a shop, deleted after 14 days. It never leaves your device.\n- Directory: which invitation you came to the provider directory from, for two hours and only in that tab.\n- Notifications: your installation's identifier, if you turned them on.\n\nSince all of this is needed for the service, we do not ask for separate permission. You can clear it in your browser settings or by uninstalling the app; some features will then stop remembering you."
      },
      app: {
        heading: "App permissions",
        body: "The DOne app for iOS and Android only asks for permissions when you use the feature that needs them:\n\n- Camera and photos: to upload photos, a logo or a cover to your invitation or your catalog. We only see the photos you choose.\n- Notifications: to tell you about guest replies and your gift list. You can turn them off in the system settings.\n- Files: to upload a provider verification document or a song, you pick the file in the system picker; no separate permission is needed.\n\nThe app does not ask for your location or your contacts, and does not use the microphone. On the web, the directory's «Use my location» button asks your browser for permission and sends only an approximate location (rounded to roughly one kilometer) to find providers nearby; we do not store it. On the map where the host marks the event venue, «Use my location» only centers the map: only the point you confirm is saved."
      },
      changes: {
        heading: "Changes to this policy",
        body: "If we change this policy, we will publish the new version on this page with its number and effective date. If the change is significant (for example, a new use of your data), we will tell you by email before it applies. If the change needs your consent, we will not apply it to your data until we have it."
      },
      contact: {
        heading: "Contact",
        body: "- Privacy email: privacidad@doneapp.events\n- Controller: [RAZÓN SOCIAL], tax ID [NIT]\n- Address: [DOMICILIO], Bolivia"
      }
    }
  },
  terms: {
    title: "Terms of use",
    description: "The rules for using DOne: your account, your celebrations, your guests' data, the provider directory and your rights as a consumer.",
    lead: "These terms are the agreement between you and DOne. By creating an account or using the service you accept them, so read them calmly. If anything is unclear, write to us before accepting.",
    sections: {
      acceptance: {
        heading: "Who provides the service",
        body: "DOne is a service of [RAZÓN SOCIAL], tax ID (NIT) [NIT], with registered address at [DOMICILIO], Bolivia.\n\nBy ticking the acceptance box when you sign up, or by using DOne without an account (for example, to reply to an invitation), you accept these terms and the Privacy policy. That electronic acceptance is valid under Law 164 and its regulation. We record which version you accepted and when."
      },
      definitions: {
        heading: "Words we use",
        body: "- DOne or «we»: the service and the company that provides it.\n- Host: whoever creates a celebration and its invitation, including the organizers they give access to.\n- Guest: whoever receives an invitation and replies.\n- Provider: a business that lists services or products in the directory.\n- Celebration: the event a host creates, with its invitation, guest list and gift list.\n- Content: the texts, photos, music, designs and anything else someone uploads to DOne."
      },
      service: {
        heading: "What DOne is",
        body: "DOne lets you:\n\n- Create and publish digital invitations with their own link.\n- Receive and organize attendance replies.\n- Share a gift list.\n- Find providers for the celebration and ask them for quotes.\n- Translate the invitation into other languages.\n\nDOne works on the web and in the iOS and Android apps. Some features may be available on only one of them."
      },
      eligibility: {
        heading: "Who can use DOne",
        body: "- To create an account you must be over 18 and able to accept this agreement.\n- If you create an account on behalf of a company, you confirm you can represent it.\n- Replying to an invitation needs no account. If the guest is a minor, they reply with the permission of whoever is responsible for them."
      },
      account: {
        heading: "Your account",
        body: "- Use real details and keep them up to date.\n- Choose a strong password and do not share it. If you think someone got into your account, change it and write to us.\n- You are responsible for what is done from your account, unless you told us about unauthorized access.\n- You can delete your account whenever you want from the app, under Profile. Deleting it also deletes your celebrations and their guests."
      },
      hosts: {
        heading: "If you are a host",
        body: "When you add guests, you decide whom you invite and why. That is why you agree to:\n\n- Have those people's permission to use their name and contact details, and their parents' or guardians' permission if they are minors.\n- Use the data and replies only to organize your celebration, without sharing them or using them for anything else.\n- Not add data you do not need, such as ID documents or health information the person did not give you for that.\n- Handle, or forward to us, your guests' requests about their data.\n\nThe celebration's information (date, venue, schedule) is yours. Check it is correct before sharing the link."
      },
      guests: {
        heading: "If you are a guest",
        body: "- You can reply without creating an account. Your link is personal: do not share it unless you want someone else to reply for you.\n- What you write (your reply, companions, notes and message) is seen by the host.\n- If you reserve a gift, the reservation lets the others know so it is not repeated. You can cancel it with your link.\n- If you do not want more emails about an invitation, use the unsubscribe link in the email."
      },
      providers: {
        heading: "If you are a provider",
        body: "- The information in your listing (services, prices, photos, hours and conditions) must be truthful, current and complete, as Law 453 requires. You are responsible for it.\n- We may verify your business before showing your listing or your products as gifts, and ask you for documents to do so.\n- Agreements, prices, payments, invoices, deliveries and warranties are between you and your customer. DOne makes the contact easier but is not a party to that sale.\n- You may use the details of people who contact you only to answer that enquiry.\n- Commercial terms with DOne (for example, charges for contacts received) are governed by the provider agreement you accept separately."
      },
      gifts: {
        heading: "Gift list and purchases",
        body: "DOne does not sell products, charge money or process payments. The gift list shows providers' products or links chosen by the host; when you tap «See at the store» or «Order on WhatsApp» you leave DOne and buy directly from the provider, under its conditions.\n\nPrices and availability are reported by the provider and may change. A reservation on the list only tells the other guests: it does not set aside stock or guarantee the purchase."
      },
      content: {
        heading: "Your content",
        body: "What you upload (texts, photos, music, designs) remains yours. So that we can show it, you give us a free, non-exclusive permission limited to providing the service: to store it, adapt it to each screen size, translate it and show it to whoever has the link. That permission ends when you delete it, except in backups until they expire.\n\nOnly upload content you have rights to. If you use someone else's music, photos or texts, you need their permission. If someone tells us, with good grounds, that some content infringes their rights, we may remove it."
      },
      translation: {
        heading: "Automatic translation",
        body: "DOne can automatically translate your invitation into other languages with an engine installed on our own server. An automatic translation may contain mistakes or sound unnatural: review it before publishing and correct it when needed. The text you wrote in your own language is the one that counts."
      },
      acceptableUse: {
        heading: "What is not allowed",
        body: "Do not use DOne to:\n\n- Send unsolicited messages, chain letters or mass advertising.\n- Pretend to be another person or company.\n- Publish illegal, violent, discriminatory or sexually explicit content, or content that violates someone's privacy.\n- Collect other people's data without their permission.\n- Try to get into other people's accounts, bypass security controls, copy the service by automated means or disrupt it.\n\nAnyone can report an invitation from the invitation itself. We review every report."
      },
      price: {
        heading: "Price",
        body: "Today, creating invitations, replying to them and using the gift list is free. If we offer paid features in the future, before you buy them you will see the total price in bolivianos, taxes included, and what it covers. Nothing will be charged without your express acceptance. For providers, the provider agreement applies."
      },
      consumer: {
        heading: "Your rights as a consumer",
        body: "These terms do not limit the rights you have under Law 453, the General Law on the Rights of Users and Consumers. Among others, you have the right to:\n\n- Truthful, clear and complete information about the service.\n- Fair and non-discriminatory treatment.\n- Have your complaint handled.\n\nIf you have a complaint, write to contacto@doneapp.events. We will answer within 15 business days at most. If you are not satisfied, you can go to the consumer protection authority."
      },
      availability: {
        heading: "Availability and changes to the service",
        body: "We work to keep DOne available at all times, but there may be interruptions for maintenance, failures or reasons beyond our control. We will announce scheduled maintenance in advance when possible.\n\nWe may improve, change or remove features. If we remove an important feature or stop providing the service, we will give you at least 30 days' notice so you can download what you need."
      },
      liability: {
        heading: "Liability",
        body: "- We are liable for damage caused by our own breach, under Bolivian law.\n- We are not liable for what hosts, guests and providers agree among themselves, or for the quality of providers' products or services.\n- We are not liable for the content each person publishes, or for interruptions caused by force majeure or by third-party services we do not control.\n- None of this limits liability that the law does not allow to be limited, such as liability for willful misconduct or the liability that protects consumers."
      },
      ip: {
        heading: "DOne's brand and software",
        body: "The DOne name, its logo, the design templates and the software belong to [RAZÓN SOCIAL] or to whoever licensed them to us. You may use them only to use the service. Maps are © OpenStreetMap contributors (ODbL license)."
      },
      termination: {
        heading: "Suspension and closing an account",
        body: "- You can stop using DOne and delete your account whenever you want.\n- We may suspend or close an account that breaches these terms seriously or repeatedly, or when an authority orders it. Except in urgent cases or when others are at risk, we will tell you first, with the reason, so you can respond.\n- When an account is closed, its data is deleted as described in the Privacy policy."
      },
      changes: {
        heading: "Changes to these terms",
        body: "If we change these terms, we will publish the new version with its number and effective date. If the change affects you, we will tell you by email before it applies. If you disagree, you can delete your account before that date."
      },
      law: {
        heading: "Governing law and complaints",
        body: "These terms are governed by the laws of the Plurinational State of Bolivia, in particular the Commercial Code, Law 164 and its regulation, and Law 453.\n\nBefore anything else, write to us: almost everything gets solved that way. If we cannot reach an agreement, the courts of the city of the registered address given at the start of these terms will have jurisdiction, without prejudice to your right as a consumer to complain to the consumer protection authority or to the courts where you live."
      },
      contact: {
        heading: "Contact",
        body: "- Questions and complaints: contacto@doneapp.events\n- Personal data: privacidad@doneapp.events\n- [RAZÓN SOCIAL], tax ID [NIT], [DOMICILIO], Bolivia"
      }
    }
  },
  consent: {
    accept: "I accept the Terms of use and the Privacy policy.",
    required: "To create your account you need to accept the terms and the privacy policy.",
    read: "Read the terms and the policy"
  }
};

# Changelog

## [Unreleased]

### Added

- Notifications in the phone and tablet apps, for the kinds each person chooses under
  Settings: chat, answers, board notices and calls. They say who, never what, and nights
  are quiet. The app asks only after a tap.
- Three widgets for phones and tablets: the family board, the weather and a countdown, over
  the family's own scenery in the light of the hour.
- A call stays in sight outside the app: on the iPhone's lock screen and island, and in a
  notification on Android. On an iPhone it goes on behind other apps, with the camera off.

- The header and sidebar select Bundu Family’s canonical Mzizi brand mark with
  `brand="bundu-family"` from `@bundu/ui`. The phone, tablet and TV apps read the
  same package’s published baobab and mineral tokens (Refs #109).

- The app now shares the Google Play closed-testing opt-in for phones, tablets
  and Google TV, with listed-email instructions (Refs #119).

- Google TV installation steps under Install on another device, including the
  invited Google account, remote installation and compatibility checks (Refs #119).

- Public Terms of service at `/terms`, linked from the landing page, for families
  using the website and phone, tablet and TV apps (Refs #119).

- Each family chooses the shares on its stocks page. A parent finds them by company name
  under Choose shares, and every screen of the family shows them within a minute. Until
  then a family sees the usual five. Shares now show the company's name, and the currency
  they are traded in.
- Delete my account, under Settings, Privacy, on the website and in the phone and tablet
  apps. It says what we delete, what stays and that it takes up to 30 days, and you can
  change your mind until then. Parents see who asked. We are told by email, and a person
  does the deleting, because the account also opens other Mukoko apps.
- A landing page at home.bundu.family for anyone who isn't signed in: who the app helps,
  what it does and how to get in, under a family around a campfire at Victoria Falls. The
  sign-in screens, and the TV's code, now stand in the savanna. Both follow the sun.
- The App Store pictures of the iPhone, iPad and Apple TV apps are in `tv/store/`, and an
  Expo workflow, `store-listing.yml`, puts them on the App Store pages as a draft. The
  pictures for Google Play are in `tv/store/google-play/`.
- The weather and the light in the themes follow the home address in your profile: on a
  TV you signed in, and on a phone, tablet or computer that isn't using its own position.
  Settings offers Home and Work too. A place picked by hand still wins, and a TV whose
  clock is set for another part of the world isn't taken to be at home. Only a position
  to about a kilometre is used, never the address (`/api/signage/own-places`).
- An adult can save a home and a work address under Profile, on the website and in the
  phone and tablet apps. Only they can see it.
- A new Profile, and a page of its own for Settings, in the look of all Bundu apps: a
  honeycomb card with your name, and tabs. Profile has You and My family. Settings has
  General, Privacy and Security, and works the same on a phone and a computer. Only
  parents see an email address or the links to other Bundu apps.
- The new Profile and Settings in the phone and tablet apps too, with the same card, tabs
  and order as the website. You can change your name there.
- The phone, tablet and Apple TV apps look and work like the website: the same header with
  search, call and profile, the same sidebar, mineral strip, floating bar, page design,
  colours and icons. Search is in the phone and tablet app too.
- A bar along the bottom of the Apple TV app, and a sidebar left of it. The bar fades after
  ten seconds, and the next press only brings it back.
- The phone and tablet app's chat has what the website's has: hold a message to answer it,
  react to it, report it or block who wrote it. It shows photos, who is writing and who
  has seen your newest message, and doesn't send rude words.
- Send a photo from the phone and tablet app. The app gets only the photo you pick, and
  sends a smaller copy without where and when it was taken.
- App Store pictures of the Apple TV app's bar and sidebar. A change to a script that only
  takes store pictures no longer releases the TV apps.
- Every release tells TestFlight's testers what is new and what to try
  (`tv/scripts/test-notes.mjs`), from the titles of the merged pull requests.
- Block someone in the family chat. What they write and how they react disappears for
  whoever blocked them. They aren't told. The family's parents see it under People, and
  can undo it.
- A filter for rude words in English, Afrikaans, Shona and Ndebele. It works on the
  device, so also in an encrypted chat. A message with one isn't sent, and one that
  arrives shows stars instead (`lib/family/word-filter.ts`, for the apps too).
- Photos in the family chat. Parents can send them, and children once a parent allows
  it. The device makes a photo smaller and leaves out where it was taken. Only the
  family can open it, and removing it deletes it.
- Press a chat message to answer it, react to it or remove it. An answer shows the
  message it is about, and reactions show on the TV as well.
- The chat says who is writing, and who has seen your newest message.
- Report a message, on the board too. It disappears for whoever reported it, and the
  family's parents are asked to look at it. Whoever wrote the message isn't told, also
  when that is a parent.
- Search, first in the header and in the sidebar. It finds people, messages, notices,
  settings, themes and guides, and looks only on the device: nothing typed is sent
  anywhere. It says when older messages aren't covered.
- Profile in the phone and tablet app shows where to write to us, and has a button to ask
  us to delete your account.
- End-to-end encryption for the family chat, switched off for every family while it is
  tried with a made-up one (`seal/`, `lib/family/sealed/`). Messages are locked on the
  device that writes them, and only devices a parent let in can open them, so the server
  holds nothing readable. The keys also hold against a future quantum computer. Under
  People, a parent compares a code before letting a phone, tablet or TV in, and can take
  one out. The board is not locked.
- The same encryption in the phone, tablet and Apple TV apps, also switched off. For now
  only test builds carry it, and the apps in the stores are built without it. An app and
  a browser read each other's messages, and keys never go into a phone's backup.
- One name for the family and for every Mukoko app. Change it with the pencil beside it
  on Profile. Someone whose account has no name is asked for it once after signing in on the
  website, and can skip it. A name typed in the chat before is kept, and becomes the
  shared one only when there was none.
- A Christmas train in the northern Christmas theme. It steams along the far shore of
  the lake about once a minute, with its windows lit. Shooting stars cross the night sky.
- Weather for your suburb. Settings finds suburbs as well as towns, and a web browser
  has a "Use my location" button. Browsers no longer ask for the location when the
  display opens.
- A better first guess of a device's place. When its time zone can't belong to the
  country of its internet address, the time zone's main town is used.
- The weather panel says when its place is only a guess, and where to change it.
- Weather comes from Mukoko Weather over a private link between the two Workers. If it
  is slow or down, the last weather stays for up to three hours. An estimate from the
  usual season is no longer shown as today's weather.
- The TV, phone and tablet apps get the weather and places through the family home too,
  so they find suburbs and no other service sees their internet address.
- The phone and tablet app can show the weather where you are. It asks after a tap, for
  a rough position, and only while the app is open.
- Towns to pick with a remote across Singapore, not only two.
- Nobody can create an account from the family's sign-in page. "Create one" there now
  leads to a page that says the family is private and to ask a parent.
- A family call starts as a voice call or a video call, in the app and on the website.
  Anyone can turn their camera on or off during the call, and a voice call never asks
  for the camera. The others and the TV see the first letter of the name meanwhile.
- A page to install the Android app: a button on the device itself, and a QR code and
  link for any other one, with numbered steps for phones, tablets and Google TV. It
  shows once after signing in, and stays under Profile. Only signed-in family members
  see the link, which is the new setting `PLAY_TEST_URL`.
- The install page asks which phone and which TV you have, so an iPhone with a Google
  TV, or an Android phone with an Apple TV, gets the right steps for each. iPhones see
  it after signing in too.
- The chat works like the ones people know: your own messages on the right, everyone
  else's on the left, grouped by person and by day, with a button back to the newest.
  Its header has the family's name, how many are in and the call button. A bar says who
  is on a call and leads there. Tablets and computers show the board beside the chat.
- The newest notice stays in sight above the chat and on the display's campfire,
  however many messages come after it.
- The campfire on the display leads to writing and to the call, except on a TV.
- `/api/family/on-call` names who is on the family's call now, to someone who hasn't
  joined. The chat will use it to ask the others in.
- The store pictures of the phone and tablet app come from a run that shows a made-up
  family, whose messages now sound like a family's.
- Family calls inside the phone and tablet app, with the same call as the website. The
  app asks for the camera and microphone the first time. The TV apps never ask.
- Every pull request also checks the TV, phone and tablet apps on their own, the way
  their release does.
- An app for Android phones and tablets, iPhone and iPad, in the same project and
  store listings as the TV apps. It has the family home, chat, board, people, themes
  and settings on its own screens, in the same sections as the website.
- Phones have Mzizi's standard navigation at the bottom of every signed-in page: Home,
  Family, Call, Themes and Profile. Family and the family call also lead home on
  tablets and computers, and so does every guide. TVs are unchanged.
- The Family page says who is signed in, whether they are a parent, which family it is,
  who is in and who is waiting, and what happens next. Everyone has the People tab;
  only parents can turn writing off there.
- The themes page also chooses a theme, and the profile page leads to settings, the
  guides and signing out.
- Apple TV follows the sun too: every scene and the screen saver show dawn, day, dusk
  or night where the TV is. Its weather settings list the country's biggest towns to
  pick with the remote, and typing a name offers every match.
- The themes follow the sun where each screen is: dawn, day, dusk and night, each
  painted for every theme, with stars, fireflies, birds and lamps to match. The
  scene fades from one to the next. Uploaded themes can do the same with `when`.
- Pick the place for the weather and the sun from a list of the biggest towns in the
  country, with the remote alone. Typing a name offers every match, and "Find my
  place for me" looks again.
- Northern Christmas, New Year's and the family's own uploaded themes on Apple TV.
  Settings there show every theme as a picture card, with a mark on the one in use.
- Settings on Apple TV follow Mzizi's standard settings page, with the same sections
  as the website.
- The family campfire on Apple TV: who is around it, and the latest chat and notices
  as they arrive. People write on a phone or tablet. It has a switch in settings.
- Themes are picture cards in settings instead of buttons. Each shows the theme, with
  a mark on the one in use. Uploaded themes show their own sky and biggest pictures.
- A family chat and message board at `/family`. Messages arrive on every screen at
  once. People write on a phone or tablet, where the page can be added to the home
  screen, and the TV shows the messages with a code to scan. Links are never
  clickable.
- Parents can remove any message and turn writing off for someone. The family's
  circle belongs to its WorkOS organization, not to one parent: everyone in the
  organization joins by giving their name, its Guardians are the parents, and someone
  who leaves it can no longer read or write. A parent goes first. The app explains
  how to stay safe before anyone writes.
- A family is a private circle in Mukoko, its chat is that circle's campfire and its
  board is what people post to the circle, through the servers API. This needs
  `SERVERS_API_KEY`.
- The display has a campfire: the family in a circle around the fire, with the
  latest chat and notices, live. Settings can hide it.
- Phones and tablets keep a copy of the last messages, which signing out removes.
- A profile page at `/profile`, opened from settings on phones, tablets and
  computers. Each person sees how they sign in, turns two-step sign-in on or off, and
  removes passkeys. Changes need a code sent to their email. It uses the person's own
  sign-in, so the app still holds no WorkOS key. The guide says what to do when
  someone is locked out.
- Settings now use Mzizi's standard settings page, and the profile its standard
  profile page, in Mzizi's own colours whatever theme the display has. Settings fill
  the screen in five sections: Theme, Display, Weather, Account and More. With a
  remote, up and down move through the sections, and right goes into one.
- A new app icon: a homestead under a baobab at sunset. It is on both TV apps, and
  the website now has it in browser tabs and on phone and tablet home screens.
- A screen saver. When nobody has touched a TV for four minutes, the family home
  becomes a moving picture with the time on it, and any button brings it back. It is
  on in the TV apps and off in a browser, with a switch in settings. Android TVs that
  let people choose a screen saver can also pick it from their own list.
- An Apple TV app, in `tv/`. Apple TV has no web view, so it has its own screens for
  signing in, the time, weather, news and settings. Family calls, quests, share
  prices and exchange rates are not in it yet.
- The Google TV and Apple TV apps report their own crashes to Sentry too, under the
  same rules as the website, plus the model of the TV and its software version.
  Readable reports from them need a `SENTRY_AUTH_TOKEN` in Expo; without it they
  build and report all the same.
- Errors on the website go to Sentry, so a fault on a family's screen is noticed
  without anyone reporting it. Errors only: no timings, logs or recordings, and
  names, emails, messages, codes and addresses are taken out before anything is
  sent (`lib/monitoring`). The privacy policy says so. Nothing is sent from a build
  that Cloudflare didn't make.
- A guide at `/help/getting-started` for the family home itself: the TV app,
  signing in, the remote, settings and calls. The help and support pages are
  plainer, and nothing on them mentions Mukoko any more.
- Family video calls. A phone, tablet or computer joins at `/calls` with its camera
  and microphone, and the TV shows everyone in a grid at `/calls/tv`, reached with
  the remote. Sound stays on the phones, so the TV causes no echo. Calls are never
  recorded, and a phone always shows when a TV is showing the call. Set the four
  `REALTIME_` secrets before deploying, or the deploy fails.
- A button to sign in on the same phone or tablet, instead of scanning its screen.
- Settings has a theme picker. Mzizi stays the normal look, and nothing changes
  until someone picks another. The first other theme is African Christmas: a
  countdown, and a family baobab that gains a beaded ornament for each of the
  day's three family quests. Quests are saved on each device.
- African Christmas is a painted, moving scene of a stormy dusk on the Zambezi.
  Elephants and giraffes walk past a village and balancing rocks, egrets fly home,
  a hippo surfaces, and the river, grass, clouds and lights move. It stands still
  on devices set to reduce motion.
- A New Year's theme: a family around a campfire above Victoria Falls by moonlight,
  with falling water, mist, a moonbow and fireworks. It counts the sleeps to New
  Year, then the hours and seconds on the last day. At midnight it wishes everyone
  a happy New Year in English, Shona and Ndebele, with an hour of fireworks. It
  stands still on devices set to reduce motion.
- A northern Christmas theme: a snowy village under the northern lights, with the
  family round a fire beside a lit tree. Snow falls, chimneys smoke, the tree lights
  take turns, and Father Christmas crosses the sky. It counts the sleeps to
  Christmas, and stands still on devices set to reduce motion.
- Families can add their own themes. Someone uploads a zip at `/themes` on a phone or
  computer, and it appears in settings on every screen of that family. A theme is
  pictures, colours, movement and a countdown, described in a `theme.json`, and never
  code. A zip that is wrong, too heavy for a TV, hard to read or flashing is refused
  with what to fix. Pictures are kept per family in a new Durable Object, `ThemeBox`,
  and need a sign-in to see. The guide, with a sample to start from, is at
  `/help/themes`.
- A Google TV app, in `tv/`. It opens the family home with nothing to type, and Back
  and the arrow keys work the way they do in other TV apps. If the page keeps
  crashing it says so and retries, instead of leaving a black screen. An Expo
  workflow, run by hand, builds it and sends it to Play's internal testing.
- Every screen works with a TV remote alone, with a clear ring on what is selected:
  settings, the sign-in problems, missing pages and the screens for when something
  broke. A remote that loses its place gets it back on the next key press.
- Settings links to the privacy policy. On a TV the arrows scroll it, and OK or Back
  returns to the display.
- Settings has a switch to keep the screen on. It is off in the TV app, so the TV
  sleeps as usual, and on in a browser.
- A new device signs in with a code or a QR code that you approve on your phone.
  Only members of an approved family organization in WorkOS get in, and nothing
  else in the app opens before that. Set `WORKOS_CLIENT_ID` and
  `FAMILY_ORGANIZATION_IDS`, or the app stays closed.
- Settings has a button to sign the device out. Moving a device to another family
  clears the settings the last one left on it.

### Changed

- Inside the iPhone and iPad app, the install page and the guides are about iPhone, iPad and
  Apple TV only, and the stocks page shows only exchange rates of the European Central Bank.
  The website and the Android app keep everything.
- The privacy policy says where news and share prices are shown, and the landing page says,
  as the policy does, that a parent asks us to add someone.
- The App Store pages are for 1.22.0, and the Apple TV privacy text there says where to
  delete an account.
- Every icon in the phone, tablet and TV apps is Mzizi's own. `lucide-react-native` is gone.
- The website's phone bar and profile card are Mzizi's own again (4.61.0), and so is every
  icon. `lucide-react` is gone.
- Settings on a TV are Mzizi's own page now, so a fix there reaches this app too. They look
  and work as before with the remote.
- The phone and tablet app knows your name from the other Mukoko apps. It greets you with it
  before you join the chat and fills it in for a call, and asks only when there is none.
- The top of the website and of the phone and tablet app, and their menus, show the wild
  dog and "Family". The app is still called Bundu Family everywhere else.
- A new app icon in the sketch style of the family's wild dog: the dog under a baobab, in
  one brown ink on savanna gold. It is on the phone, tablet and TV apps, their opening
  pictures, Google TV's banner, Apple TV's top shelf and the website. A browser tab shows
  the dog alone, and round icons on Android keep the dog inside the circle.
- Every page now has the same design: the same title, width, cards, rows, switches and
  buttons as Settings. People, joining, waiting for a parent, starting a call, share
  prices, themes and Help each had their own. Help is one short list, and a TV's family
  page is dark like its other pages.
- A TV opens with a floating bar: Home, Family, Call, Themes and Profile, with Home
  chosen. Left of it a sidebar slides in with everything else, and right or Back closes
  it. The bar fades after ten seconds, and any button brings it back.
- Bundu Family's main colour is baobab, the brown of the tree's bark, instead of purple:
  buttons, tabs, your own messages, the header and the ring around what you chose. Dark
  screens use its lighter tone, so it can be read, and seen across a room. The themes
  keep their own scenes. The header shows Bundu Family's mark, the wild dog. The
  apps have the same colour.
- Every page has the same Bundu header, with the app's name, its sections, the family
  call and the profile, and the seven mineral colours down its left edge. On a phone
  the menu at the foot floats over the page. The chat keeps its own smaller header on
  a phone, and a TV has neither.
- An icon at the start of the header opens a sidebar with everything in the app, from
  the chat to installing it on another device and signing out. Not on a TV.
- The website's icons are Mzizi's own, from one list that the apps can share.
- The people around the fire in the northern Christmas and New Year's themes, and the
  snowman, keep still. They used to hop and sway, which looked creepy.
- The guides, support, privacy, themes and install pages share one layout, in the same
  look as settings. Support and privacy have a way home at the top.
- Settings and the profile page share one new layout: a list of sections beside the one
  that shows on tablets, computers and TVs, and a list that leads to each section on a
  phone. Links go straight to a section, Back works, and every switch says what it
  does. The remote works as before.
- The app is now called Bundu Family, instead of Bundu Family Home. The apps show it
  under their icon, on their first screen and in the TV apps' pictures. Its address and
  package names stay the same, so they update in place. bundu.family and
  www.bundu.family lead to
  home.bundu.family.
- The install page has the TestFlight steps for iPhone, iPad and Apple TV ready. They
  show once there is a link.
- Cloudflare's records of the app no longer hold anyone's internet address or map
  position, and traces keep the path of an address without its query, as logs do.
- The privacy page says which records of a call are kept.
- The chat in the phone and tablet app looks like other chat apps: your own messages on
  the right, what one person says in one go kept together, and a divider for each day.
  The header has the family's name, who is in, and a button that calls them. While
  someone is on a call, the chat and Home ask you to join. Hold a message to remove it.
- The app shows sign-in safety, adding a theme, stocks, the guides and the privacy policy
  inside itself, already signed in. It no longer sends anyone to a browser to sign in
  again.
- The display fits each browser: on an upright phone or tablet the clock and weather
  share the top with the campfire right below, and large computer screens show more
  instead of everything bigger. TVs keep their layout.
- Remove shows after pressing a message, so many more messages fit.
- The TV apps open on a picture that fills the screen, instead of a small one in the
  middle. The top of Apple TV's home screen shows the same homestead as the icon.
- A TV app whose icon isn't the one in `tv/assets` is no longer sent to testers.
- Apple TV uses the same typefaces as the website: Noto Sans, Noto Serif for the
  settings title and JetBrains Mono for the sign-in code, all built into the app.
- The screen saver's card says AM or PM, and has the weather on its own line with an
  icon, above the place. A clear night shows a moon. Places found from the internet no
  longer end in a country code.
- The family campfire is in the middle of the display in every theme. Weather and, when
  it is on, news share the right side. New Year's countdown moves under the clock. On
  phones the campfire comes right after the clock. Apple TV has the same arrangement.
- A device's place is rounded to about a kilometre before it is kept or looked up.
  Places saved earlier are rounded too. When an internet guess disagrees with the
  device's clock, the scene follows the clock.
- Phones, tablets and computers sign in on WorkOS's own page and come straight back
  to where they were. The QR code and short code are for TVs only. Signing out in a
  browser also signs out of WorkOS, so the next person on a shared tablet is asked
  who they are. Devices already signed in stay signed in.
- The home screen icon on phones and tablets is the family's baobab, like the TV app.
- A merged change to the TV app releases it by itself: it gets a version, notes on
  GitHub, and new builds for the Google TV and Apple TV testers.
- Share prices and exchange rates have left the family's display. They have their
  own page, `/stocks`, which opens from settings and works with a TV remote.
- News headlines start switched off, and go off once on screens that already show
  them, because children use this app. Turn them back on in settings.
- The app runs on a Cloudflare Worker at `home.bundu.family` instead of Vercel. The
  display takes its rough location from Cloudflare.

- Signing in opens the display. It used to open the landing page after signing out.
- The privacy policy says that children can have accounts, added by an adult, and
  what a parent can ask for. It used to say that accounts are for adults.
- The privacy policy covers this app: sign-in, cookies, location and the services
  that receive something. It used to say that the app sets no sign-in cookies.
- A widget or a display that breaks tries again on its own after half a minute.

### Removed

- `SERVERS_API_KEY`. The servers API knows this app by the name in its binding.
- News headlines in the phone, tablet and Apple TV apps. The App Store asks for the rights to
  everything an app shows, and headlines belong to other publishers. The website still has
  them, switched off until someone turns them on.
- The share price history that nothing used: its two databases, `/api/prices`,
  `/api/cron/prices` and `CRON_SECRET`, with the guides for the old portfolio app. The
  stocks page is unchanged. Also three unused building blocks for screens.
- The Mukoko marketing page, and the portfolio, account settings, device setup and
  device pairing pages, which only said that they were being rebuilt. `/` opens the
  display.
- The Vercel settings, the Python health check (now part of the app) and the
  price update schedule, which had no database to update.

### Fixed

- TestFlight's notes left out what is new, because the release job didn't know its own version.
  A change to only the Expo workflows no longer releases the TV apps.
- Messages reach the iPhone, iPad and Apple TV apps at once. Their live connection never
  opened, so a new message showed up to a minute late.
- The time shows once in each message in the Android app, not twice.
- On a touch screen, the button under a form works on the first tap. The bottom bar came
  back in the middle of the tap and took it, when joining the family among others.
- Family calls connect from the iPhone and iPad app. The site accepts nothing older than
  TLS 1.3, and React Native's live connection on Apple devices stops at 1.2, so every
  call was turned away.
- A call that doesn't connect says what went wrong. It blamed the internet every time.
- The board and the chat show on every device signed in to the family. A TV, or a second
  account of someone who had already joined, was shown an empty family until a name was
  typed on it. Giving a name is still what lets someone write.
- A parent is no longer told that a parent has to go first when the family's circle
  can't be opened for another reason. The page says the fault is in the app, and the
  log keeps the reason.
- News shows when someone turns it on. Google News refuses requests from Cloudflare,
  so headlines now come from the publishers' own feeds: New Zimbabwe, NewsDay, BBC
  News, The Guardian, The Straits Times and CNA. When none answers, the display says
  so instead of showing nothing. News still starts off.
- On a phone held upright, weather and news were off the side of the screen. They now
  sit below the clock, and the page scrolls. The buttons at the
  bottom fit too.
- African Christmas stands still on devices set to reduce motion. It kept moving.
- The clock no longer makes the whole display draw twice on devices outside UTC. The
  server used to write its own time first, which the page then had to throw away.
- Setting a weather location that can't be found says so, instead of doing nothing.
- Share prices load again. The source had started to refuse the app's requests.

- The support form no longer claims to have sent a message it dropped. It opens
  the message in the visitor's email app and says that they still need to send it.
- The display draws the forecast itself instead of embedding a page whose menu
  covered it.
- Share prices show in US dollars, and in Singapore dollars only on a display in
  Singapore.

### Security

- Trying to sign in over and over from one internet address is stopped for a minute, and
  nothing sent to the app may be endless.
- Every page that needs a sign-in now asks for it in one shared place.
- Pages may only load what the app uses: its own scripts, pictures and fonts, the
  weather, place names and error reports. No other site can show the app inside its own
  page, and the rest of Mzizi's security headers are on every answer.
- The fonts come from this site instead of Google, so opening a page no longer tells
  Google about it.
- Patched `cross-spawn`, `ws`, `parse5`, `vite`, `css-what` and `domutils`.
- CI runs on Node 24; Node 20 no longer gets security fixes.

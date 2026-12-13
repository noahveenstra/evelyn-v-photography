import { email, requireValue, string } from './common.ts'

// The editorial build, local Worker form, CRM view and validator use the same keys.
export const services = ['Wedding', 'Elopement', 'Engagement', 'Couples session', 'Portraits', 'Something else']
export const flexibility = ['Yes, we can move it', 'No, the date is set', 'We haven’t picked a date yet']
const limits = {
  name: 100, lastName: 99, instagram: 60, email: 200, phone: 40,
  partner: 100, partnerLastName: 100, service: 50, date: 80, flexible: 50,
  location: 140, budget: 80, message: 1200, why: 800, referral: 100, questions: 800,
}
const required = new Set(['name', 'lastName', 'email', 'service', 'message'])
export const labels = {
  name: 'First name', lastName: 'Last name', instagram: 'Instagram handle',
  email: 'Email', phone: 'Phone number', partner: 'Partner’s first name', partnerLastName: 'Partner’s last name',
  service: 'What’s the occasion?', date: 'Date or time of year', flexible: 'Is the date flexible?',
  location: 'Venue or city', budget: 'What budget do you have in mind?',
  message: 'What’s your vision for the photos?', why: 'What drew you to my work?',
  referral: 'How did you hear about me?', questions: 'What questions do you have for me?',
} satisfies Record<keyof typeof limits, string>

export function inquiryAnswers(data: Record<string, unknown>, local: boolean) {
  const answers: Record<string, string> = {}
  for (const key of Object.keys(limits) as (keyof typeof limits)[]) {
    const value = data[key]
    if (!required.has(key) && (value === undefined || value === '')) continue
    answers[key] = string(value, limits[key])
  }
  answers.email = email(answers.email, local)
  requireValue(services.includes(answers.service))
  requireValue(!answers.flexible || flexibility.includes(answers.flexible))
  requireValue(answers.flexible !== flexibility[1] || answers.date)
  const name = string(answers.name + ' ' + answers.lastName)
  requireValue(!/[\r\n]/.test(name))
  return { name, address: answers.email, answers: JSON.stringify(answers) }
}

function field(key: keyof typeof limits, attributes = '', rows = 0) {
  const options = key === 'service' ? services : key === 'flexible' ? flexibility : null
  const props = 'name="' + key + '"' + (required.has(key) ? ' required' : '')
  let control
  if (options) {
    const prompt = key === 'service' ? 'Choose a session' : 'Choose an answer'
    control = '<select ' + props + '><option value="">' + prompt + '</option>' +
      options.map(option => '<option>' + option + '</option>').join('') + '</select>'
  } else {
    const input = props + ' maxlength="' + limits[key] + '"'
    control = rows ? '<textarea ' + input + ' rows="' + rows + '"></textarea>' :
      '<input ' + input + ' ' + attributes + '>'
  }
  return '<label><span>' + labels[key] + (required.has(key) ? ' *' : '') + '</span>' + control + '</label>'
}

export const inquiryFields = `
  <fieldset>
    <legend>About you</legend>
    <div class="names">${field('name', 'autocomplete="given-name"')}${field('lastName', 'autocomplete="family-name"')}</div>
    ${field('instagram', 'autocapitalize="none" spellcheck="false"')}
    ${field('email', 'type="email" autocomplete="email" autocapitalize="none" spellcheck="false"')}
    ${field('phone', 'type="tel" autocomplete="tel"')}
    <div class="names">${field('partner', 'autocomplete="off"')}${field('partnerLastName', 'autocomplete="off"')}</div>
  </fieldset>
  <fieldset>
    <legend>What you’re planning</legend>
    ${field('service')}
    ${field('date')}
    ${field('flexible')}
    ${field('location')}
    ${field('budget')}
  </fieldset>
  <fieldset>
    <legend>A little more</legend>
    ${field('message', '', 5)}
    <div class="references" hidden>
      <label>Inspiration photos (optional)
        <input type="file" multiple accept="image/jpeg,image/png,image/webp" aria-describedby="photo-hint">
      </label>
      <p id="photo-hint">Add up to three JPEG, PNG or WebP images, up to 10 MB each. Only share photos you have permission to send.</p>
      <div class="thumbnails"></div>
      <p role="status"></p>
    </div>
    ${field('why', '', 3)}
    ${field('referral')}
    ${field('questions', '', 3)}
  </fieldset>`

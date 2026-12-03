export function RegistrationNameFields() {
  return (
    <div className="grid items-start gap-3.5 min-[480px]:grid-cols-[repeat(2,minmax(0,1fr))_minmax(84px,0.8fr)]">
      <div className="account-field">
        <label htmlFor="firstName">First name</label>
        <input id="firstName" name="firstName" autoComplete="given-name" maxLength={70} required />
      </div>
      <div className="account-field">
        <label htmlFor="lastName">Last name</label>
        <input id="lastName" name="lastName" autoComplete="family-name" maxLength={70} required />
      </div>
      <div className="account-field">
        <label htmlFor="middleInitial">Middle initial</label>
        <input id="middleInitial" name="middleInitial" autoComplete="additional-name"
          maxLength={2} pattern="\p{L}\.?" aria-describedby="middle-initial-hint" />
        <small id="middle-initial-hint" className="text-muted">Optional</small>
      </div>
    </div>
  )
}

export function StudentRegistrationFields() {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2.5 text-sm font-semibold">Student details</legend>
      <div className="grid items-start gap-3.5 min-[480px]:grid-cols-2">
        <div className="account-field">
          <label htmlFor="course">Course</label>
          <select id="course" name="course" defaultValue="" required>
            <option value="" disabled>Select course</option>
            <option value="BSIT">BSIT</option>
            <option value="BSCS">BSCS</option>
          </select>
        </div>
        <div className="account-field">
          <label htmlFor="studentNumber">Student number</label>
          <input id="studentNumber" name="studentNumber" placeholder="234-12345M"
            pattern="[0-9]{3}-[0-9]{5}[A-Za-z]" maxLength={10}
            title="Use the format 234-12345M" required />
        </div>
        <div className="account-field">
          <label htmlFor="yearLevel">Current year</label>
          <select id="yearLevel" name="yearLevel" defaultValue="" required>
            <option value="" disabled>Select year</option>
            <option value="1">1st year</option>
            <option value="2">2nd year</option>
            <option value="3">3rd year</option>
            <option value="4">4th year</option>
          </select>
        </div>
        <div className="account-field">
          <label htmlFor="section">Section</label>
          <input id="section" name="section" placeholder="e.g. A" maxLength={30} required />
        </div>
      </div>
    </fieldset>
  )
}

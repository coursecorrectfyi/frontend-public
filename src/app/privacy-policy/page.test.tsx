import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CONTACT_EMAIL, OPERATOR_NAME, PRIVACY_EMAIL } from '@/config/content/contact'
import { expectMainLayout, renderPage } from '@/test/pages'
import { metadata } from './layout'
import PrivacyPolicy from './page'

// UI inventory: /privacy-policy.

describe('privacy policy page', () => {
  it('has its own title, description and canonical URL', () => {
    expect(metadata.title).toBe('Privacy Policy | CourseCorrect')
    expect(metadata.description).toBeTruthy()
    expect(metadata.alternates?.canonical).toBe('https://coursecorrect.fyi/privacy-policy')
  })

  it('has every section of the policy', async () => {
    await renderPage(<PrivacyPolicy />)
    expectMainLayout()
    expect(screen.getByRole('heading', { name: 'Privacy Policy' })).toBeInTheDocument()
    for (const section of [
      'Information We Collect', 'Cora Chat', 'Service Providers', 'Affiliate Links', 'Cookies and Browser Storage',
      'Your Rights', 'International Transfers', 'Data Security', "Children's Privacy", 'Changes to This Policy',
      'Who We Are',
    ]) {
      expect(screen.getByRole('heading', { name: section })).toBeInTheDocument()
    }
  })

  it('names the operator and gives the privacy and contact emails (src/config/content/contact.ts)', async () => {
    await renderPage(<PrivacyPolicy />)
    const escape = (text: string) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    for (const text of [OPERATOR_NAME, PRIVACY_EMAIL, CONTACT_EMAIL]) {
      expect(screen.getAllByText(escape(text)).length).toBeGreaterThan(0)
    }
  })
})

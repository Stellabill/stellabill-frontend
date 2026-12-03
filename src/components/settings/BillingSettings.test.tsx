import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BillingSettings from './BillingSettings'
import { subscriptions } from '../../api/client'

vi.mock('../../api/client', () => ({
  subscriptions: {
    cancel: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    downgrade: vi.fn(),
    reactivate: vi.fn(),
  },
}))

function getPaymentMethodRow(last4: string): HTMLElement {
  const removeButton = screen.getByRole('button', {
    name: 'Remove payment method ending in ' + last4,
  })
  const row = removeButton.parentElement?.parentElement
  if (!row) {
    throw new Error('Could not locate payment method row for card ending in ' + last4)
  }
  return row
}

describe('BillingSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(subscriptions.cancel).mockResolvedValue({
      id: 'SUB-1',
      status: 'Cancelled',
    })
  })

  describe('billing preferences and save flow', () => {
    it('renders the billing-interval select with monthly option and saves edits through handleSave', async () => {
      const user = userEvent.setup()
      const onSave = vi.fn().mockResolvedValue(undefined)

      render(<BillingSettings onSave={onSave} />)

      const billingCycleSelect = screen.getByLabelText(/^billing cycle$/i) as HTMLSelectElement
      expect(billingCycleSelect).toBeDisabled()
      expect(billingCycleSelect).toHaveValue('monthly')

      const optionValues = Array.from(billingCycleSelect.options).map((opt) => opt.value)
      expect(optionValues).toContain('monthly')
      expect(optionValues).toContain('yearly')

      await user.click(screen.getByRole('button', { name: /^edit$/i }))
      expect(billingCycleSelect).toBeEnabled()

      await user.selectOptions(billingCycleSelect, 'yearly')
      expect(billingCycleSelect).toHaveValue('yearly')

      await user.click(screen.getByRole('button', { name: /save changes/i }))

      await waitFor(() => {
        expect(onSave).toHaveBeenCalledTimes(1)
      })

      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          billingCycle: 'yearly',
          invoiceEmail: 'billing@acme.com',
          autoPay: true,
          emailInvoices: true,
        })
      )

      expect(await screen.findByText(/^saved$/i)).toBeInTheDocument()
      expect(billingCycleSelect).toBeDisabled()
    })

    it('calls onSave with current billing preferences and closes edit mode on success', async () => {
      const user = userEvent.setup()
      const onSave = vi.fn().mockResolvedValue(undefined)

      render(<BillingSettings onSave={onSave} />)

      await user.click(screen.getByRole('button', { name: /edit/i }))

      const invoiceEmailInput = screen.getByLabelText(/^invoice email$/i)
      await user.clear(invoiceEmailInput)
      await user.type(invoiceEmailInput, 'finance@acme.com')

      await user.click(screen.getByRole('button', { name: /save changes/i }))

      await waitFor(() => {
        expect(onSave).toHaveBeenCalledTimes(1)
      })

      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          invoiceEmail: 'finance@acme.com',
          billingCycle: 'monthly',
        })
      )

      expect(await screen.findByText(/saved/i)).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /save changes/i })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /edit/i })).toBeInTheDocument()
    })

    it('disables the Save button while saving is pending', async () => {
      const user = userEvent.setup()
      let resolveSave!: () => void
      const onSave = vi.fn(
        () =>
          new Promise<void>((resolve) => {
            resolveSave = resolve
          })
      )

      render(<BillingSettings onSave={onSave} />)

      await user.click(screen.getByRole('button', { name: /edit/i }))
      const saveButton = screen.getByRole('button', { name: /save changes/i })
      await user.click(saveButton)

      expect(saveButton).toBeDisabled()

      resolveSave()

      await waitFor(() => {
        expect(screen.getByText(/saved/i)).toBeInTheDocument()
      })
    })

    it('shows an error message and keeps edit mode open when onSave fails', async () => {
      const user = userEvent.setup()
      const onSave = vi.fn().mockRejectedValue(new Error('Network error'))

      render(<BillingSettings onSave={onSave} />)

      await user.click(screen.getByRole('button', { name: /edit/i }))
      await user.click(screen.getByRole('button', { name: /save changes/i }))

      expect(await screen.findByRole('alert')).toHaveTextContent(/network error/i)
      expect(screen.getByRole('button', { name: /save changes/i })).toBeEnabled()
    })

    it('exits edit mode without calling onSave when Cancel is clicked', async () => {
      const user = userEvent.setup()
      const onSave = vi.fn().mockResolvedValue(undefined)

      render(<BillingSettings onSave={onSave} />)

      await user.click(screen.getByRole('button', { name: /^edit$/i }))
      expect(screen.getByRole('button', { name: /save changes/i })).toBeInTheDocument()

      const cancelButtons = screen.getAllByRole('button', { name: /^cancel$/i })
      await user.click(cancelButtons[0])

      expect(screen.queryByRole('button', { name: /save changes/i })).not.toBeInTheDocument()
      expect(screen.getByLabelText(/^billing cycle$/i)).toBeDisabled()
      expect(onSave).not.toHaveBeenCalled()
    })
  })

  describe('payment methods', () => {
    it('shows Default badge with no Set Default button on default card and moves the badge when Set Default is clicked on another card', async () => {
      const user = userEvent.setup()

      render(<BillingSettings />)

      const visaRow = getPaymentMethodRow('4242')
      const mastercardRow = getPaymentMethodRow('5555')

      expect(within(visaRow).getByText('Default')).toBeInTheDocument()
      expect(within(visaRow).queryByRole('button', { name: /set default/i })).not.toBeInTheDocument()

      expect(within(mastercardRow).queryByText('Default')).not.toBeInTheDocument()
      const setDefaultBtn = within(mastercardRow).getByRole('button', { name: /set default/i })

      await user.click(setDefaultBtn)

      const updatedVisaRow = getPaymentMethodRow('4242')
      const updatedMastercardRow = getPaymentMethodRow('5555')

      expect(within(updatedMastercardRow).getByText('Default')).toBeInTheDocument()
      expect(
        within(updatedMastercardRow).queryByRole('button', { name: /set default/i })
      ).not.toBeInTheDocument()

      expect(within(updatedVisaRow).queryByText('Default')).not.toBeInTheDocument()
      expect(within(updatedVisaRow).getByRole('button', { name: /set default/i })).toBeInTheDocument()
    })

    it('opens Remove payment method? dialog, keeps the card on cancel, and deletes only that card on confirm', async () => {
      const user = userEvent.setup()

      render(<BillingSettings />)

      expect(screen.getByText('2 methods')).toBeInTheDocument()

      // Open removal dialog for card ending in 5555 and cancel
      await user.click(
        screen.getByRole('button', { name: 'Remove payment method ending in 5555' })
      )

      const dialogOnCancel = screen.getByRole('alertdialog')
      expect(
        within(dialogOnCancel).getByRole('heading', { name: 'Remove payment method?' })
      ).toBeInTheDocument()
      expect(
        within(dialogOnCancel).getByText(/Mastercard ending in 5555 will no longer be available/i)
      ).toBeInTheDocument()

      await user.click(within(dialogOnCancel).getByRole('button', { name: 'Keep method' }))

      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      expect(screen.getByText(/Visa •••• 4242/)).toBeInTheDocument()
      expect(screen.getByText(/Mastercard •••• 5555/)).toBeInTheDocument()
      expect(screen.getByText('2 methods')).toBeInTheDocument()

      // Open removal dialog again and confirm deletion
      await user.click(
        screen.getByRole('button', { name: 'Remove payment method ending in 5555' })
      )

      const dialogOnConfirm = screen.getByRole('alertdialog')
      expect(
        within(dialogOnConfirm).getByRole('heading', { name: 'Remove payment method?' })
      ).toBeInTheDocument()

      await user.click(within(dialogOnConfirm).getByRole('button', { name: 'Remove method' }))

      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      expect(screen.queryByText(/Mastercard •••• 5555/)).not.toBeInTheDocument()
      expect(screen.getByText(/Visa •••• 4242/)).toBeInTheDocument()
      expect(screen.getByText('1 methods')).toBeInTheDocument()
    })

    it('opens and closes the Add Payment Method modal', async () => {
      const user = userEvent.setup()

      render(<BillingSettings />)

      await user.click(screen.getByRole('button', { name: /add method/i }))
      expect(screen.getByRole('heading', { name: 'Add Payment Method' })).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: /^cancel$/i }))
      expect(screen.queryByRole('heading', { name: 'Add Payment Method' })).not.toBeInTheDocument()
    })
  })

  describe('billing history', () => {
    it('renders the empty invoice state message', () => {
      render(<BillingSettings />)

      expect(screen.getByText('No billing history available')).toBeInTheDocument()
      expect(
        screen.getByText('Your invoices and payment history will appear here')
      ).toBeInTheDocument()
    })
  })

  describe('danger zone subscription cancellation', () => {
    it('opens Cancel subscription? dialog from the danger zone and closes it on cancel without calling the API', async () => {
      const user = userEvent.setup()

      render(<BillingSettings />)

      const dangerZone = screen.getByTestId('danger-zone')
      await user.click(within(dangerZone).getByRole('button', { name: /cancel subscription/i }))

      const dialog = screen.getByRole('alertdialog')
      expect(
        within(dialog).getByRole('heading', { name: 'Cancel subscription?' })
      ).toBeInTheDocument()

      await user.click(within(dialog).getByRole('button', { name: 'Keep subscription' }))

      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      expect(subscriptions.cancel).not.toHaveBeenCalled()
    })

    it('confirms Cancel subscription?, calls subscriptions.cancel, and closes the dialog', async () => {
      const user = userEvent.setup()

      render(<BillingSettings subscriptionId="SUB-42" />)

      const dangerZone = screen.getByTestId('danger-zone')
      await user.click(within(dangerZone).getByRole('button', { name: /cancel subscription/i }))

      const dialog = screen.getByRole('alertdialog')
      expect(
        within(dialog).getByRole('heading', { name: 'Cancel subscription?' })
      ).toBeInTheDocument()

      await user.click(within(dialog).getByRole('button', { name: 'Cancel subscription' }))

      await waitFor(() => {
        expect(subscriptions.cancel).toHaveBeenCalledWith('SUB-42')
      })

      await waitFor(() => {
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      })

      expect(
        within(dangerZone).getByRole('button', { name: /cancel subscription/i })
      ).toBeDisabled()
      expect(within(dangerZone).getByText('Your subscription has been cancelled.')).toBeInTheDocument()
    })

    it('rolls back subscription status and keeps dialog open if cancellation fails', async () => {
      const user = userEvent.setup()
      vi.mocked(subscriptions.cancel).mockRejectedValueOnce(new Error('Cancel failed'))

      render(<BillingSettings subscriptionId="SUB-99" />)

      const dangerZone = screen.getByTestId('danger-zone')
      await user.click(within(dangerZone).getByRole('button', { name: /cancel subscription/i }))

      const dialog = screen.getByRole('alertdialog')
      await user.click(within(dialog).getByRole('button', { name: 'Cancel subscription' }))

      await waitFor(() => {
        expect(subscriptions.cancel).toHaveBeenCalledWith('SUB-99')
      })

      await waitFor(() => {
        expect(screen.getByText('Cancel failed')).toBeInTheDocument()
      })
      expect(screen.getByRole('alertdialog')).toBeInTheDocument()
      expect(
        within(dangerZone).getByRole('button', { name: /cancel subscription/i })
      ).toBeEnabled()
    })
  })
})

import type { ComponentProps } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import ReviewStepDefault, { ReviewStep } from './ReviewStep';

type ReviewStepProps = ComponentProps<typeof ReviewStep>;

const DEFAULT_SECTIONS: ReviewStepProps['sections'] = [
  {
    id: 'business',
    label: 'Business Information',
    value: 'Acme Corp — https://acme.example — United States',
    editLink: '/onboarding/business',
  },
  {
    id: 'payout',
    label: 'Payout Address',
    value: 'GABCD12345...WXYZ6789',
    editLink: '/onboarding/payout',
  },
];

function renderReviewStep(overrides: Partial<ReviewStepProps> = {}) {
  const props: ReviewStepProps = {
    title: 'Review and confirm',
    sections: DEFAULT_SECTIONS,
    onSectionEdit: vi.fn(),
    primaryAction: {
      label: 'Complete setup',
      onClick: vi.fn(),
    },
    ...overrides,
  };

  return {
    ...render(<ReviewStep {...props} />),
    props,
  };
}

describe('ReviewStep', () => {
  it('exports ReviewStep as both named and default export', () => {
    expect(ReviewStepDefault).toBe(ReviewStep);
  });

  describe('title and subtitle', () => {
    it('renders the title heading and omits the subtitle when not provided', () => {
      const { container } = renderReviewStep({
        title: 'Confirm your details',
        subtitle: undefined,
      });

      expect(
        screen.getByRole('heading', { level: 2, name: 'Confirm your details' }),
      ).toBeInTheDocument();
      expect(container.querySelector('p')).not.toBeInTheDocument();
    });

    it('renders the subtitle when provided', () => {
      renderReviewStep({
        title: 'Review and confirm',
        subtitle: 'Verify your business and payout details before submitting.',
      });

      expect(
        screen.getByRole('heading', { level: 2, name: 'Review and confirm' }),
      ).toBeInTheDocument();
      const subtitle = screen.getByText(
        'Verify your business and payout details before submitting.',
      );
      expect(subtitle).toBeInTheDocument();
      expect(subtitle.tagName).toBe('P');
    });

    it('omits the subtitle paragraph when subtitle is an empty string', () => {
      const { container } = renderReviewStep({ subtitle: '' });
      expect(container.querySelector('p')).not.toBeInTheDocument();
    });
  });

  describe('sections and editing', () => {
    it('renders each section label, value, and accessible Edit button', () => {
      renderReviewStep();

      for (const section of DEFAULT_SECTIONS) {
        expect(screen.getByText(section.label)).toBeInTheDocument();
        expect(screen.getByText(section.value)).toBeInTheDocument();

        const editButton = screen.getByRole('button', {
          name: 'Edit ' + section.label,
        });
        expect(editButton).toBeInTheDocument();
        expect(editButton).toHaveAttribute('type', 'button');
      }
    });

    it('calls onSectionEdit with the matching section id when Edit {label} is clicked', async () => {
      const user = userEvent.setup();
      const onSectionEdit = vi.fn();
      renderReviewStep({ onSectionEdit });

      await user.click(
        screen.getByRole('button', { name: 'Edit Business Information' }),
      );
      expect(onSectionEdit).toHaveBeenCalledTimes(1);
      expect(onSectionEdit).toHaveBeenLastCalledWith('business');

      await user.click(
        screen.getByRole('button', { name: 'Edit Payout Address' }),
      );
      expect(onSectionEdit).toHaveBeenCalledTimes(2);
      expect(onSectionEdit).toHaveBeenLastCalledWith('payout');
    });

    it('renders cleanly when sections is empty', () => {
      renderReviewStep({ sections: [] });

      expect(screen.queryByRole('button', { name: /^Edit / })).not.toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Complete setup' }),
      ).toBeInTheDocument();
    });
  });

  describe('primary action', () => {
    it('renders the primary action button and calls onClick when clicked', async () => {
      const user = userEvent.setup();
      const onPrimaryClick = vi.fn();
      renderReviewStep({
        primaryAction: {
          label: 'Complete setup',
          onClick: onPrimaryClick,
        },
      });

      const primaryButton = screen.getByRole('button', {
        name: 'Complete setup',
      });
      expect(primaryButton).toBeEnabled();
      expect(primaryButton).toHaveAttribute('aria-busy', 'false');

      await user.click(primaryButton);
      expect(onPrimaryClick).toHaveBeenCalledTimes(1);
    });

    it('disables the primary action and blocks clicks when disabled is true', async () => {
      const user = userEvent.setup();
      const onPrimaryClick = vi.fn();
      renderReviewStep({
        primaryAction: {
          label: 'Complete setup',
          onClick: onPrimaryClick,
          disabled: true,
        },
      });

      const primaryButton = screen.getByRole('button', {
        name: 'Complete setup',
      });
      expect(primaryButton).toBeDisabled();
      expect(primaryButton).toHaveAttribute('aria-busy', 'false');

      await user.click(primaryButton);
      expect(onPrimaryClick).not.toHaveBeenCalled();
    });

    it('marks the primary action busy, shows a spinner, and blocks clicks when loading is true', async () => {
      const user = userEvent.setup();
      const onPrimaryClick = vi.fn();
      renderReviewStep({
        primaryAction: {
          label: 'Completing...',
          onClick: onPrimaryClick,
          loading: true,
        },
      });

      const primaryButton = screen.getByRole('button', {
        name: 'Completing...',
      });
      expect(primaryButton).toBeDisabled();
      expect(primaryButton).toHaveAttribute('aria-busy', 'true');
      expect(primaryButton.querySelector('svg.animate-spin')).toBeInTheDocument();

      await user.click(primaryButton);
      expect(onPrimaryClick).not.toHaveBeenCalled();
    });
  });

  describe('secondary action and footer help', () => {
    it('omits secondaryAction and footerHelp when not provided', () => {
      renderReviewStep({
        sections: [],
        secondaryAction: undefined,
        footerHelp: undefined,
      });

      const buttons = screen.getAllByRole('button');
      expect(buttons).toHaveLength(1);
      expect(buttons[0]).toHaveTextContent('Complete setup');
    });

    it('renders secondaryAction when provided and calls its onClick', async () => {
      const user = userEvent.setup();
      const onPrimaryClick = vi.fn();
      const onSecondaryClick = vi.fn();
      renderReviewStep({
        primaryAction: {
          label: 'Complete setup',
          onClick: onPrimaryClick,
        },
        secondaryAction: {
          label: 'Back',
          onClick: onSecondaryClick,
        },
      });

      const secondaryButton = screen.getByRole('button', { name: 'Back' });
      expect(secondaryButton).toBeInTheDocument();

      await user.click(secondaryButton);
      expect(onSecondaryClick).toHaveBeenCalledTimes(1);
      expect(onPrimaryClick).not.toHaveBeenCalled();
    });

    it('renders footerHelp when provided and calls its onClick', async () => {
      const user = userEvent.setup();
      const onPrimaryClick = vi.fn();
      const onFooterHelpClick = vi.fn();
      renderReviewStep({
        primaryAction: {
          label: 'Complete setup',
          onClick: onPrimaryClick,
        },
        footerHelp: {
          label: 'Questions? Contact support',
          onClick: onFooterHelpClick,
        },
      });

      const helpButton = screen.getByRole('button', {
        name: 'Questions? Contact support',
      });
      expect(helpButton).toBeInTheDocument();
      expect(helpButton).toHaveAttribute('type', 'button');

      await user.click(helpButton);
      expect(onFooterHelpClick).toHaveBeenCalledTimes(1);
      expect(onPrimaryClick).not.toHaveBeenCalled();
    });

    it('renders both secondaryAction and footerHelp together and dispatches each handler independently', async () => {
      const user = userEvent.setup();
      const onPrimaryClick = vi.fn();
      const onSecondaryClick = vi.fn();
      const onFooterHelpClick = vi.fn();
      renderReviewStep({
        primaryAction: {
          label: 'Complete setup',
          onClick: onPrimaryClick,
        },
        secondaryAction: {
          label: 'Back',
          onClick: onSecondaryClick,
        },
        footerHelp: {
          label: 'Need help?',
          onClick: onFooterHelpClick,
        },
      });

      await user.click(screen.getByRole('button', { name: 'Back' }));
      expect(onSecondaryClick).toHaveBeenCalledTimes(1);
      expect(onFooterHelpClick).not.toHaveBeenCalled();
      expect(onPrimaryClick).not.toHaveBeenCalled();

      await user.click(screen.getByRole('button', { name: 'Need help?' }));
      expect(onFooterHelpClick).toHaveBeenCalledTimes(1);
      expect(onSecondaryClick).toHaveBeenCalledTimes(1);
      expect(onPrimaryClick).not.toHaveBeenCalled();
    });
  });
});

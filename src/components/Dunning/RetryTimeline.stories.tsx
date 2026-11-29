import type { Meta, StoryObj } from '@storybook/react';
import type { ComponentProps } from 'react';
import RetryTimeline from './RetryTimeline';

type Attempt = ComponentProps<typeof RetryTimeline>['attempts'][number];

const baseTime = Date.now();
const dateLabel = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

function attempt(id: string, hoursFromNow: number, status: Attempt['status']): Attempt {
  const date = new Date(baseTime + hoursFromNow * 60 * 60 * 1000);
  return { id, status, when: dateLabel.format(date), scheduledAt: date.toISOString() };
}

const meta = {
  title: 'Components/Dunning/RetryTimeline',
  component: RetryTimeline,
  tags: ['autodocs'],
  decorators: [(Story) => <div data-theme="dark"><Story /></div>],
  argTypes: {
    attempts: { control: 'object', description: 'Scheduled retry attempts' },
    maxVisible: { control: { type: 'number', min: 1, step: 1 } },
    whyContent: { control: 'text', description: 'Explanation shown in the scheduling popover' },
  },
} satisfies Meta<typeof RetryTimeline>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Upcoming: Story = {
  args: {
    attempts: [attempt('upcoming-1', 6, 'upcoming'), attempt('upcoming-2', 24, 'upcoming')],
    maxVisible: 3,
  },
};

export const InProgress: Story = {
  args: {
    attempts: [
      attempt('progress-1', -24, 'failed'),
      attempt('progress-2', 4, 'upcoming'),
      attempt('progress-3', 28, 'upcoming'),
    ],
    maxVisible: 2,
    whyContent: 'Later attempts are scheduled when payment is more likely to succeed.',
  },
};

export const Exhausted: Story = {
  args: {
    attempts: [
      attempt('exhausted-1', -48, 'failed'),
      attempt('exhausted-2', -24, 'failed'),
      attempt('exhausted-3', -2, 'failed'),
    ],
    maxVisible: 3,
  },
};

import type { Meta, StoryObj } from "@storybook/react-vite";

import { Progress, ProgressLabel, ProgressValue } from "./progress";

const meta = {
  args: {
    value: 60,
  },
  argTypes: {
    value: {
      control: { max: 100, min: 0, step: 1, type: "range" },
    },
  },
  component: Progress,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  title: "Components/Progress",
} satisfies Meta<typeof Progress>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => <Progress {...args} className="w-80" />,
};

export const WithLabel: Story = {
  render: (args) => (
    <Progress {...args} className="w-80">
      <ProgressLabel>Uploading</ProgressLabel>
      <ProgressValue />
    </Progress>
  ),
};

export const Indeterminate: Story = {
  args: {
    value: null,
  },
  render: (args) => (
    <Progress {...args} className="w-80">
      <ProgressLabel>Preparing</ProgressLabel>
    </Progress>
  ),
};

import type { Meta, StoryObj } from "@storybook/react-vite";

import { Label } from "./label";
import { Textarea } from "./textarea";

const meta = {
  args: {
    placeholder: "Type your message here.",
  },
  component: Textarea,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  title: "Components/Textarea",
} satisfies Meta<typeof Textarea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => <Textarea {...args} className="w-80" />,
};

export const Disabled: Story = {
  args: {
    disabled: true,
  },
  render: (args) => <Textarea {...args} className="w-80" />,
};

export const Invalid: Story = {
  args: {
    "aria-invalid": true,
    defaultValue: "Too short",
  },
  render: (args) => <Textarea {...args} className="w-80" />,
};

export const WithLabel: Story = {
  render: (args) => (
    <div className="flex w-80 flex-col gap-2">
      <Label htmlFor="textarea-message">Your message</Label>
      <Textarea {...args} id="textarea-message" />
    </div>
  ),
};

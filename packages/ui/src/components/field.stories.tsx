import type { Meta, StoryObj } from "@storybook/react-vite";

import { Checkbox } from "./checkbox";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from "./field";
import { Input } from "./input";
import { Switch } from "./switch";
import { Textarea } from "./textarea";

const meta = {
  argTypes: {
    orientation: {
      control: "select",
      options: ["vertical", "horizontal", "responsive"],
    },
  },
  component: Field,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  title: "Components/Field",
} satisfies Meta<typeof Field>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    orientation: "vertical",
  },
  render: (args) => (
    <Field {...args} className="w-80">
      <FieldLabel htmlFor="field-email">Email</FieldLabel>
      <Input id="field-email" placeholder="you@example.com" type="email" />
      <FieldDescription>We will never share your email.</FieldDescription>
    </Field>
  ),
};

export const Horizontal: Story = {
  args: {
    orientation: "horizontal",
  },
  render: (args) => (
    <Field {...args} className="w-80">
      <FieldContent>
        <FieldTitle>Marketing emails</FieldTitle>
        <FieldDescription>
          Receive product updates and announcements.
        </FieldDescription>
      </FieldContent>
      <Switch id="field-marketing" />
    </Field>
  ),
};

export const Invalid: Story = {
  args: {
    orientation: "vertical",
  },
  render: (args) => (
    <Field {...args} className="w-80" data-invalid>
      <FieldLabel htmlFor="field-username">Username</FieldLabel>
      <Input aria-invalid defaultValue="a" id="field-username" />
      <FieldError errors={[{ message: "Must be at least 3 characters." }]} />
    </Field>
  ),
};

export const Group: Story = {
  render: () => (
    <FieldSet className="w-80">
      <FieldLegend>Profile</FieldLegend>
      <FieldDescription>
        This is displayed on your public page.
      </FieldDescription>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="field-group-name">Name</FieldLabel>
          <Input id="field-group-name" placeholder="Lucas" />
        </Field>
        <Field>
          <FieldLabel htmlFor="field-group-bio">Bio</FieldLabel>
          <Textarea id="field-group-bio" placeholder="Tell us about yourself" />
        </Field>
        <FieldSeparator>Or</FieldSeparator>
        <Field orientation="horizontal">
          <Checkbox id="field-group-import" />
          <FieldLabel htmlFor="field-group-import">
            Import from GitHub
          </FieldLabel>
        </Field>
      </FieldGroup>
    </FieldSet>
  ),
};

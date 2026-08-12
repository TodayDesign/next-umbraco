import type { Meta, StoryObj } from "@storybook/react-vite";
import { toast } from "sonner";

import { Button } from "./button";
import { Toaster } from "./sonner";

const meta = {
  component: Toaster,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  title: "Components/Sonner",
} satisfies Meta<typeof Toaster>;

export default meta;
type Story = StoryObj<typeof meta>;

const showDefault = () =>
  toast("Event created", {
    description: "Monday, 28 July at 10:00",
  });

const showSuccess = () => toast.success("Saved");
const showError = () => toast.error("Failed to save");
const showWarning = () => toast.warning("Quota almost full");
const showInfo = () => toast.info("A new version is available");
const showLoading = () => toast.loading("Uploading...");

const showWithAction = () =>
  toast("File deleted", {
    action: {
      label: "Undo",
      onClick: () => toast.success("Restored"),
    },
  });

export const Default: Story = {
  render: (args) => (
    <>
      <Button onClick={showDefault} variant="outline">
        Show toast
      </Button>
      <Toaster {...args} />
    </>
  ),
};

export const Variants: Story = {
  render: (args) => (
    <>
      <div className="flex flex-wrap gap-2">
        <Button onClick={showSuccess} variant="outline">
          Success
        </Button>
        <Button onClick={showError} variant="outline">
          Error
        </Button>
        <Button onClick={showWarning} variant="outline">
          Warning
        </Button>
        <Button onClick={showInfo} variant="outline">
          Info
        </Button>
        <Button onClick={showLoading} variant="outline">
          Loading
        </Button>
      </div>
      <Toaster {...args} />
    </>
  ),
};

export const WithAction: Story = {
  render: (args) => (
    <>
      <Button onClick={showWithAction} variant="outline">
        Delete file
      </Button>
      <Toaster {...args} />
    </>
  ),
};

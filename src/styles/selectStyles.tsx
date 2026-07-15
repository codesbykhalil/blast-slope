import React from "react"
import { ChevronDown } from "lucide-react"
import { Z_INDEX } from "~/constants/zIndex"

export const sidebarSelectOverrides = {
  Popover: {
    props: {
      overrides: {
        Body: {
          style: {
            zIndex: Z_INDEX.floatingPopover,
          },
        },
      },
    },
  },
  ControlContainer: {
    style: ({ $isFocused, $disabled }: any) => ({
      backgroundColor: "#f8f8fb",
      borderRadius: "8px",
      minHeight: "auto",
      padding: "0",
      ":hover": ($isFocused || $disabled) ? {} : {
        borderLeftColor: "#000000",
        borderRightColor: "#000000",
        borderTopColor: "#000000",
        borderBottomColor: "#000000",
      },
    }),
  },
  ValueContainer: {
    style: {
      padding: "8px",
    },
  },
  Placeholder: {
    style: {
      fontSize: "12px",
    },
  },
  SingleValue: {
    style: {
      fontSize: "12px",
    },
  },
  SelectArrow: {
    component: ({ $isOpen }: any) => (
      <ChevronDown
        size={18}
        style={{
          transform: $isOpen ? "rotate(180deg)" : "rotate(0deg)",
          transition: "transform 0.2s ease",
        }}
      />
    ),
  },
  DropdownListItem: {
    style: {
      fontSize: "12px",
      ":hover": {
        backgroundColor: "#f5f5f5",
      },
    },
  },
  OptionContent: {
    style: {
      fontSize: "12px",
    },
  },
}

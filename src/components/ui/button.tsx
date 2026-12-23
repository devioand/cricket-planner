"use client";

import { forwardRef } from "react";
import { Button as ChakraButton, ButtonProps } from "@chakra-ui/react";

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(props, ref) {
    const {
      variant = "solid",
      size = "lg",
      colorPalette = "brand",
      ...rest
    } = props;

    return (
      <ChakraButton
        ref={ref}
        variant={variant}
        size={size}
        colorPalette={colorPalette}
        borderRadius="14px"
        {...rest}
      />
    );
  }
);

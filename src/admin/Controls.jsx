import React from 'react';
import { Button as MuiButton, IconButton, Tooltip } from '@mui/material';

export function Button({ children, className, title, ...props }) {
  const icon = React.isValidElement(children) && (title || props['aria-label']);
  if (icon)
    return (
      <Tooltip title={title || ''}>
        <IconButton size="small" aria-label={title} className={className} {...props}>
          {children}
        </IconButton>
      </Tooltip>
    );
  return (
    <MuiButton
      size="small"
      disableElevation
      variant={className === 'primary' ? 'contained' : 'outlined'}
      title={title}
      className={className}
      {...props}
    >
      {children}
    </MuiButton>
  );
}

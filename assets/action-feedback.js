window.gpAction = function gpAction(handler) {
  return async function handleAction(event) {
    const control = event.type === 'submit'
      ? event.submitter || event.currentTarget.querySelector('button[type=submit]')
      : event.currentTarget;
    if (!control) return handler.call(this, event);
    if (control.hasAttribute('data-gp-pending')) {
      event.preventDefault();
      return;
    }
    const previous = control.getAttribute('aria-busy');
    control.setAttribute('data-gp-pending', '');
    control.setAttribute('aria-busy', 'true');
    try {
      return await handler.call(this, event);
    } finally {
      control.removeAttribute('data-gp-pending');
      if (previous === null) control.removeAttribute('aria-busy');
      else control.setAttribute('aria-busy', previous);
    }
  };
};

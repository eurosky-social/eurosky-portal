import { SimpleErrorReporter } from '@vinejs/vine'
import { fieldContext } from '@vinejs/vine/factories'

/**
 * Create a validation error for a field.
 *
 * @param fieldName
 *   Name of the field.
 * @param value
 *   Value of the field, passed back as `old_$fieldName`.
 * @param message
 *   Error message.
 * @param extra
 *   More values to pass back in the errors bag, by name (optional).
 * @returns
 *   Validation error.
 */
export const createFieldError = (
  fieldName: string,
  value: string,
  message: string,
  extra?: Record<string, string> | undefined
) => {
  const errorReporter = new SimpleErrorReporter()
  errorReporter.report(message, 'custom', fieldContext.create(fieldName, value))
  errorReporter.report(value, 'custom', fieldContext.create(`old_${fieldName}`, value))

  for (const [name, extraValue] of Object.entries(extra ?? {})) {
    errorReporter.report(extraValue, 'custom', fieldContext.create(name, value))
  }

  return errorReporter.createError()
}

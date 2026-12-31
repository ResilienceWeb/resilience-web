import { useState, type Ref } from 'react'
import { useForm } from 'react-hook-form'
import { useReCaptcha } from 'next-recaptcha-v3'
import { Button } from '@components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@components/ui/form'
import { Input } from '@components/ui/input'

type FormValues = {
  email: string
}

const EMAIL_RULES = {
  required: 'Please enter your email address.',
  minLength: { value: 2, message: 'Please enter your email address.' },
}

const GENERIC_ERROR =
  "Something went wrong and we couldn't add you to the list. Please try again later."

type Props = {
  /** Attached to the form element so its visibility can be observed for lazy reCAPTCHA loading. */
  formRef?: Ref<HTMLFormElement>
}

const SignupForm = ({ formRef }: Props) => {
  const { executeRecaptcha } = useReCaptcha()
  const form = useForm<FormValues>({
    defaultValues: {
      email: '',
    },
  })

  const [isSuccess, setIsSuccess] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string>()

  const onSubmit = async (data: FormValues) => {
    // Rejects when Google's script is blocked or hasn't finished loading.
    const recaptchaToken = await executeRecaptcha('form_submit').catch(
      () => null,
    )
    if (!recaptchaToken) {
      setIsSuccess(false)
      setErrorMessage(GENERIC_ERROR)
      return
    }

    const response = await fetch('/api/newsletter-subscribe', {
      method: 'POST',
      body: JSON.stringify({ email: data.email, recaptchaToken }),
      headers: { 'Content-Type': 'application/json' },
    })
    if (response.status === 201) {
      setIsSuccess(true)
      setErrorMessage(undefined)
    } else {
      setIsSuccess(false)

      const responseJson = await response.json().catch(() => ({}))
      setErrorMessage(responseJson.error ?? GENERIC_ERROR)
    }
  }

  return (
    <Form {...form}>
      <form
        ref={formRef}
        className="flex w-full items-start md:w-[450px]"
        onSubmit={form.handleSubmit(onSubmit)}
      >
        <FormField
          control={form.control}
          name="email"
          rules={EMAIL_RULES}
          render={({ field }) => (
            <FormItem className="w-full md:w-[250px]">
              <FormLabel className="sr-only">Email address</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  className="h-10 w-full rounded-r-none"
                  type="email"
                  placeholder="Your email address"
                  autoCapitalize="off"
                  autoCorrect="off"
                />
              </FormControl>
              <FormMessage />
              {isSuccess && (
                <p role="status" className="font-semibold text-green-700">
                  Thanks! You're now on our mailing list 🙌
                </p>
              )}
              {errorMessage && (
                <p role="alert" className="text-red-700">
                  {errorMessage}
                </p>
              )}
            </FormItem>
          )}
        ></FormField>
        <Button
          type="submit"
          className="h-10 cursor-pointer rounded-l-none rounded-r-md border-none text-white"
        >
          Subscribe
        </Button>
      </form>
      <p className="google-recaptcha-text mt-1 text-[10px]! max-w-[350px]">
        This site is protected by reCAPTCHA and the Google{' '}
        <a href="https://policies.google.com/privacy">Privacy Policy</a> and{' '}
        <a href="https://policies.google.com/terms">Terms of Service</a> apply.
      </p>
    </Form>
  )
}

export default SignupForm

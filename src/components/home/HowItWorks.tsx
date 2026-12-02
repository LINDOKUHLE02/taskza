"use client"

import { Icon } from "../ui/Icon"

const steps = [
  {
    title: "Describe Your Task",
    description:
      "Tell us what you need done. Select a category, add details, and set your budget. Our smart matching system finds the best taskers for your job.",
  },
  {
    title: "Get Matched with Verified Taskers",
    description:
      "We match your task with qualified, background-checked taskers in your area. Review their profiles, ratings, and pricing before accepting.",
  },
  {
    title: "Task Completed, Pay Securely",
    description:
      "Your tasker arrives on time to complete the job. Review the work, rate your experience, and pay securely through our platform.",
  },
]

export const HowItWorks = () => {
  return (
    <section className="py-20 bg-white">
      <div className="container mx-auto px-4">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold text-navy mb-4">
            How It Works
          </h2>
          <p className="text-gray-600 max-w-2xl mx-auto">
            TaskZA makes it simple to get your tasks done. Follow these three easy steps 
            and we'll connect you with professional taskers in your area.
          </p>
        </div>

        <div className="relative">
          {/* Connecting arrow line */}
          <div className="absolute left-1/2 top-0 h-full w-px bg-gray-200 -z-0 md:block hidden"></div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {steps.map((step, index) => (
              <div key={step.title} className="relative text-center">
                <div className="step-badge mx-auto mb-6 relative z-10">
                  {index + 1}
                  <div className="absolute -inset-2 rounded-full bg-emerald/20"></div>
                </div>

                <h3 className="text-navy font-bold text-lg mb-3">{step.title}</h3>
                <p className="text-gray-600 text-sm leading-relaxed">
                  {step.description}
                </p>

                {/* Arrow between steps */}
                {index < steps.length - 1 && (
                  <div className="hidden md:block absolute -right-6 top-5">
                    <Icon
                      icon="ArrowRight"
                      className="h-5 w-5 text-gray-400"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

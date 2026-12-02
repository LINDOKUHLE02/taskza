
"use client"

import Image from "next/image"
import { Icon } from "../ui/Icon"
import { categories } from "@/data/categories"

const categoryImages: Record<string, string> = {
  Parcel: "/images/categories/parcel-pickup.png",
  Shopping: "/images/categories/shopping.jpg",
  Queue: "/images/categories/queue-standing.jpg",
  Document: "/images/categories/document-delivery.jpg",
  Car: "/images/categories/car-errands.jpg",
  Household: "/images/categories/household-help.jpg",
  Pharmacy: "/images/categories/pharmacy-pickup.jpg",
  Pet: "/images/categories/pet-errands.jpg",
  Custom: "/images/categories/custom-tasks.jpg",
}

const categoryColors: Record<string, string> = {
  Parcel: "bg-emerald-100 text-emerald-600",
  Shopping: "bg-blue-100 text-blue-600",
  Queue: "bg-purple-100 text-purple-600",
  Document: "bg-amber-100 text-amber-600",
  Car: "bg-cyan-100 text-cyan-600",
  Household: "bg-rose-100 text-rose-600",
  Pharmacy: "bg-indigo-100 text-indigo-600",
  Pet: "bg-lime-100 text-lime-600",
  Custom: "bg-gray-100 text-gray-600",
}

export const CategoryGrid = ({
  onSelect,
}: {
  onSelect?: (category: typeof categories[number]) => void
}) => {

  const getCategoryKey = (title: string) => {
    const normalizedTitle = title.trim().toLowerCase()

    const match = Object.keys(categoryColors).find((key) =>
      normalizedTitle.startsWith(key.toLowerCase())
    )

    return match || "Custom"
  }

  return (
    <section className="py-20 bg-gray-50">
      <div className="container mx-auto px-4">

        {/* Section Heading */}
        <div className="text-center mb-12">
          <span className="inline-block text-emerald-600 font-semibold text-sm uppercase tracking-wider mb-3">
            What We Can Do For You
          </span>

          <h2 className="text-3xl md:text-4xl font-bold text-navy mb-4">
            Popular Categories
          </h2>

          <p className="text-gray-600 max-w-2xl mx-auto leading-relaxed">
            From urgent parcel deliveries to long queue standing,
            we cover all your errand needs.
          </p>
        </div>

        {/* Category Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">

          {categories.map((category) => {
            const key = getCategoryKey(category.title)
            const image = categoryImages[key]
            const colorClass = categoryColors[key]

            return (
              <button
                key={category.id}
                type="button"
                disabled={!onSelect}
                onClick={() => onSelect?.(category)}
                className="group w-full text-left bg-white rounded-2xl
                  overflow-hidden border border-gray-100 shadow-sm
                  hover:shadow-xl hover:-translate-y-1
                  transition-all duration-300
                  disabled:cursor-default"
              >

                {/* Category Image */}
                <div className="relative aspect-[4/3] overflow-hidden bg-gray-100">

                  {image ? (
                    <Image
                      src={image}
                      alt={`${category.title} service`}
                      fill
                      sizes="(max-width: 640px) 100vw,
                        (max-width: 1024px) 50vw, 25vw"
                      className="object-cover
                        group-hover:scale-110
                        transition-transform duration-500"
                    />
                  ) : (
                    <div className={`w-full h-full flex items-center justify-center ${colorClass}`}>
                      <Icon
                        icon={category.icon}
                        className="h-12 w-12"
                      />
                    </div>
                  )}

                  {/* Image Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t
                    from-navy/30 via-transparent to-transparent
                    opacity-70" />

                </div>

                {/* Category Details */}
                <div className="p-5">

                  <h3 className="text-lg font-bold text-navy mb-2
                    group-hover:text-emerald-600 transition-colors">
                    {category.title}
                  </h3>

                  <p className="text-gray-500 text-sm leading-relaxed
                    min-h-[42px]">
                    {category.description}
                  </p>

                  {/* Price and Explore */}
                  <div className="flex items-center justify-between mt-5 pt-4 border-t border-gray-100">

                    <span className="text-emerald-600 font-bold text-lg">
                      {category.startingPrice}
                    </span>

                    <span className="text-emerald-600 text-sm font-semibold
                      group-hover:translate-x-1 transition-transform">
                      Explore →
                    </span>

                  </div>

                </div>

              </button>
            )
          })}

        </div>
      </div>
    </section>
  )
}

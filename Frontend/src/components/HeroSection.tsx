'use client'
import React from 'react'
import { Button } from "@/components/ui/button"
import { useRouter } from 'next/navigation'
import { useUser } from '@/context/UserContext'
import { ArrowRight } from 'lucide-react'

function HeroSection() {
  const { user } = useUser()
  const router = useRouter()

  const handleBtnClick = (route: string) => {
    router.push(route)
  }

  return (
    <section className="relative h-screen  flex items-center justify-center overflow-hidden">
      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px- text-center">
        <h1 className="text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-bold tracking-tight leading-tight mb-6">
          Understand{" "}
          <span className="text-yellow-500">
            Legal Documents.
          </span>
          <br />
          Uncover Risks.{" "}
          <span className="text-yellow-500">
            Save Hours.
          </span>
        </h1>
        <p className="text-xl sm:text-2xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto leading-relaxed mb-12">
          AI-powered analysis that{" "}
          <span className="font-semibold text-orange-500">
            spots errors, highlights risks, and saves you hours
          </span>
          {" "}— so you focus on what matters most.
        </p>
        <div className="relative flex flex-col items-center gap-6 mt-32">
          {/* Doodle overlay pointing to button */}
          <div className="absolute bottom-full left-1/2 translate-x-[40px] mb-2 hidden md:flex flex-col items-start select-none">
            <span className="font-serif italic text-blue-500 dark:text-yellow-500 font-semibold text-lg rotate-[8deg] ml-6 whitespace-nowrap">
              want to know how?
            </span>
            <svg
              width="40"
              height="40"
              viewBox="0 0 100 100"
              className="text-slate-300 dark:text-white mt-1 mr-6 fill-none stroke-current stroke-[3]"
            >
              <path d="M90 10 Q 50 10, 20 80" strokeLinecap="round" />
              <path d="M50 80 L 20 80 L 25 55" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <Button
            onClick={() => handleBtnClick('upload')}
            size="lg"
            className="bg-blue-500  dark:hover:bg-yellow-500 cursor-pointer hover:bg-black dark:hover:border-2 text-white px-8 py-4 text-lg font-semibold rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1"
          >
            {user ? 'Upload Document' : 'Try it Free - No Signup'}
            <ArrowRight className="ml-2 w-5 h-5" />
          </Button>

        </div>
      </div>
      <div className="absolute top-20 left-10 w-20 h-20 bg-blue-400/10 rounded-full blur-xl animate-pulse"></div>
      <div className="absolute bottom-20 right-10 w-32 h-32 bg-purple-400/10 rounded-full blur-xl animate-pulse delay-1000"></div>
    </section>
  )
}

export default HeroSection

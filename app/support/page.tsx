"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { StickyHeader } from "@/components/layout/sticky-header";
import { HeroSection } from "@/components/layout/hero-section";
import {
  ArrowLeft,
  MessageCircle,
  Mail,
  HelpCircle,
  Send,
  Book,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { supportQuickHelp, contactMethods } from "@/lib/data/content";
import { siteConfig } from "@/lib/data/site";
import { buildSupportMailto } from "@/lib/support-mailto";

const iconMap: Record<string, LucideIcon> = {
  Book,
  HelpCircle,
  Zap,
  Mail,
  MessageCircle,
};

const gradientMap: Record<string, string> = {
  blue: "var(--gradient-card-blue)",
  purple: "var(--gradient-card-purple)",
  green: "var(--gradient-card-green)",
};

export default function SupportPage() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    window.location.href = buildSupportMailto(formData);
    setSubmitted(true);
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  return (
    <div className="min-h-screen bg-page-light">
      <StickyHeader>
        <Link
          href="/help"
          className="flex items-center gap-2 text-purple-600 hover:text-purple-700"
        >
          <ArrowLeft className="h-5 w-5" />
          <span className="font-medium">Back to Help Center</span>
        </Link>
        <Link href="/">
          <Button size="sm" className="bg-primary hover:bg-primary/90">
            Back to Home
          </Button>
        </Link>
      </StickyHeader>

      <HeroSection
        title="Get in Touch"
        description="We're here to help. Write to us and we'll respond as soon as possible."
        icon={<MessageCircle className="h-16 w-16 mx-auto" />}
      />

      {/* Content */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-6xl mx-auto">
          {/* Quick Help */}
          <div className="mb-16">
            <h2 className="text-2xl font-bold text-gray-900 mb-6 text-center">
              Try These First
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {supportQuickHelp.map((item, idx) => {
                const Icon = iconMap[item.icon] || HelpCircle;
                return (
                  <Link key={idx} href={item.href}>
                    <Card className="border-2 hover:border-purple-200 hover:shadow-lg transition-all cursor-pointer group h-full">
                      <CardContent className="p-6 text-center">
                        <div
                          className="mx-auto mb-4 w-12 h-12 rounded-xl flex items-center justify-center"
                          style={{
                            backgroundImage: gradientMap[item.gradientKey],
                          }}
                        >
                          <Icon className="h-6 w-6 text-white" />
                        </div>
                        <h3 className="font-semibold text-gray-900 mb-2 group-hover:text-purple-600 transition-colors">
                          {item.name}
                        </h3>
                        <p className="text-sm text-gray-900">
                          {item.description}
                        </p>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            {/* Contact Form */}
            <div>
              <h2 className="text-3xl font-bold text-gray-900 mb-6">
                Send Us a Message
              </h2>

              {submitted ? (
                <Card className="border-2 border-green-200 bg-[image:var(--gradient-cta)]">
                  <CardContent className="p-8 text-center">
                    <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
                      <MessageCircle className="h-8 w-8 text-green-600" />
                    </div>
                    <h3 className="text-2xl font-bold text-gray-900 mb-4">
                      One More Step: Press Send
                    </h3>
                    <p className="text-gray-900 mb-6">
                      We&apos;ve put your message in a new email in your email
                      app. It reaches us once you press Send there. If no email
                      opened, write to{" "}
                      <a
                        href={`mailto:${siteConfig.supportEmail}`}
                        className="font-medium text-purple-600 underline"
                      >
                        {siteConfig.supportEmail}
                      </a>
                      .
                    </p>
                    <Button
                      onClick={() => setSubmitted(false)}
                      variant="outline"
                    >
                      Back to Your Message
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className="p-6">
                    <form onSubmit={handleSubmit} className="space-y-6">
                      <div>
                        <label
                          htmlFor="name"
                          className="block text-sm font-medium text-gray-900 mb-2"
                        >
                          Name *
                        </label>
                        <Input
                          id="name"
                          name="name"
                          type="text"
                          required
                          value={formData.name}
                          onChange={handleChange}
                          placeholder="Your name"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="email"
                          className="block text-sm font-medium text-gray-900 mb-2"
                        >
                          Email *
                        </label>
                        <Input
                          id="email"
                          name="email"
                          type="email"
                          required
                          value={formData.email}
                          onChange={handleChange}
                          placeholder="you@example.com"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="subject"
                          className="block text-sm font-medium text-gray-900 mb-2"
                        >
                          Subject *
                        </label>
                        <Input
                          id="subject"
                          name="subject"
                          type="text"
                          required
                          value={formData.subject}
                          onChange={handleChange}
                          placeholder="How can we help?"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="message"
                          className="block text-sm font-medium text-gray-900 mb-2"
                        >
                          Message *
                        </label>
                        <Textarea
                          id="message"
                          name="message"
                          required
                          value={formData.message}
                          onChange={handleChange}
                          placeholder="Tell us more about your question or issue..."
                          rows={6}
                        />
                      </div>

                      <Button
                        type="submit"
                        size="lg"
                        className="w-full bg-primary hover:bg-primary/90"
                      >
                        <Send className="mr-2 h-5 w-5" />
                        Write the Email
                      </Button>

                      <p className="text-sm text-gray-900 text-center">
                        * Required fields. This opens your email app.
                      </p>
                    </form>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Contact Methods */}
            <div>
              <h2 className="text-3xl font-bold text-gray-900 mb-6">
                Other Ways to Reach Us
              </h2>

              <div className="space-y-6 mb-8">
                {contactMethods.map((method, idx) => {
                  const Icon = iconMap[method.icon] || Mail;
                  return (
                    <Card key={idx} className="border-2">
                      <CardHeader>
                        <div className="flex items-start gap-4">
                          <div className="p-3 rounded-xl bg-[image:var(--gradient-brand)]">
                            <Icon className="h-6 w-6 text-white" />
                          </div>
                          <div>
                            <CardTitle className="mb-1">
                              {method.name}
                            </CardTitle>
                            <CardDescription className="text-base font-medium text-purple-600">
                              {method.description}
                            </CardDescription>
                            <p className="text-sm text-gray-900 mt-2">
                              {method.detail}
                            </p>
                          </div>
                        </div>
                      </CardHeader>
                    </Card>
                  );
                })}
              </div>

              {/* Office Info */}
              <Card className="border-2 border-blue-200 bg-[image:var(--gradient-cta)]">
                <CardHeader>
                  <CardTitle>{siteConfig.legalName}</CardTitle>
                  <CardDescription>
                    Based in {siteConfig.location} {siteConfig.locationFlag}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-gray-900 mb-4">
                    {siteConfig.companyDescription}
                  </p>
                  <div className="space-y-2">
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        Support Hours
                      </p>
                      <p className="text-sm text-gray-900">
                        {siteConfig.supportHours}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        Response Time
                      </p>
                      <p className="text-sm text-gray-900">
                        {siteConfig.responseTime}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

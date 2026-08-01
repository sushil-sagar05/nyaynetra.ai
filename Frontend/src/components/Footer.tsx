import { Github, Linkedin, Twitter, Mail, MapPin, Phone, ExternalLink } from 'lucide-react';
import React from 'react';
import { Separator } from './ui/separator';
import { Button } from './ui/button';
import Link from 'next/link';

function Footer() {
  const productLinks = [
    { name: 'Overview', href: '#overview' },
    { name: 'Features', href: '#features' },
    { name: 'How It Works', href: '#how-it-works' },
    { name: 'Pricing', href: '#pricing' },
  ];

  const companyLinks = [
    { name: 'About Us', href: '#about' },
    { name: 'Privacy Policy', href: '#privacy' },
    { name: 'Terms of Service', href: '#terms' },
    { name: 'Contact', href: '#contact' },
  ];

  const resourceLinks = [
    { name: 'Documentation', href: '#docs' },
    { name: 'Help Center', href: '#help' },
    { name: 'FAQ', href: '#faq' },
    { name: 'Blog', href: '#blog' },
  ];

  const socialLinks = [
    { 
      name: 'LinkedIn', 
      icon: <Linkedin className="w-5 h-5" />, 
      href: 'https://www.linkedin.com/in/sushil-sagar09/',
      color: 'hover:text-blue-600 dark:hover:text-blue-400'
    },
    { 
      name: 'GitHub', 
      icon: <Github className="w-5 h-5" />, 
      href: 'https://github.com/sushil-sagar05/nyaynetra.ai',
      color: 'hover:text-gray-900 dark:hover:text-white'
    },
    { 
      name: 'Twitter', 
      icon: <Twitter className="w-5 h-5" />, 
      href: 'https://x.com/noob_sagarr',
      color: 'hover:text-sky-500 dark:hover:text-sky-400'
    },
  ];

  return (
    <footer className="w-full bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700">
    <div className='flex justify-around p-4'>
      <Link href={'https://sagar-livid.vercel.app/projects/nyaynetra'}>know more about this platform</Link>
      <Link href={'https://github.com/sushil-sagar05/nyaynetra.ai'}>Make a star on github</Link>
      <Link href={'https://sagar-livid.vercel.app/'}>Meet developer behind this</Link>
    </div>
    </footer>
  );
}

export default Footer;

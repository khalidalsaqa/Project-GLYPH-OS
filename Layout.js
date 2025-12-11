import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Sidebar from '@/components/layout/Sidebar';
import CurriculumSelector from '@/components/dashboard/CurriculumSelector';
import { base44 } from '@/api/base44Client';
import { StudyProvider, useStudy } from '@/components/context/StudyContext';

// Inner layout component to consume context
const LayoutContent = ({ children }) => {
  const { profile, loading, setProfile } = useStudy();
  const [showSelector, setShowSelector] = useState(false);
  const [initChecked, setInitChecked] = useState(false);

  useEffect(() => {
    if (!loading) {
      if (!profile) {
        setShowSelector(true);
      } else {
        setShowSelector(false);
      }
      setInitChecked(true);
    }
  }, [loading, profile]);

  const handleCurriculumSelected = (newProfile) => {
    setProfile(newProfile);
    setShowSelector(false);
  };

  if (!initChecked && loading) return null; // Or a loading spinner

  return (
    <div className="flex h-screen bg-[#121212] text-white overflow-hidden font-sans">
      <Sidebar profile={profile} />
      
      <main className="flex-1 overflow-y-auto overflow-x-hidden relative">
        <div className="absolute inset-0 bg-gradient-to-br from-[#121212] via-[#121212] to-[#1a1a2e] -z-10 pointer-events-none" />
        <div className="p-6 md:p-8 max-w-7xl mx-auto min-h-full">
          {children}
        </div>
      </main>

      {showSelector && (
        <CurriculumSelector onComplete={handleCurriculumSelected} />
      )}
    </div>
  );
};

export default function Layout({ children }) {
  return (
    <StudyProvider>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;700&display=swap');
      `}</style>
      <LayoutContent>{children}</LayoutContent>
    </StudyProvider>
  );
}

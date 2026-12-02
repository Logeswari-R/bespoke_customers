import React, { useState, useEffect } from 'react'
import {
  X,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ArrowRight,
  Smartphone,
  Mail,
  Sparkles,
} from 'lucide-react'
import {
  changePasswordApi,
  sendForgotPasswordOtpApi,
  resetPasswordWithOtpApi,
} from '../../services/api'

export default function ResetPasswordModal({
  isOpen,
  onClose,
  currentUser,
  onSuccess,
}) {
  const [mode, setMode] = useState('change') // 'change' | 'otp'
  
  // Direct Change Mode State
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  // OTP Reset Mode State
  const [otpStep, setOtpStep] = useState(1) // 1: Send OTP, 2: Verify & Set New Password
  const [identifier, setIdentifier] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [otpNewPassword, setOtpNewPassword] = useState('')
  const [otpConfirmPassword, setOtpConfirmPassword] = useState('')
  const [showOtpNew, setShowOtpNew] = useState(false)
  const [showOtpConfirm, setShowOtpConfirm] = useState(false)
  const [timer, setTimer] = useState(0)

  // Common UI State
  const [isLoading, setIsLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)
  const [successMsg, setSuccessMsg] = useState(null)

  // Initialize identifier from currentUser
  useEffect(() => {
    if (currentUser) {
      setIdentifier(currentUser.email || currentUser.mobile || '')
    }
  }, [currentUser])

  // Countdown timer for OTP resend
  useEffect(() => {
    let interval = null
    if (timer > 0) {
      interval = setInterval(() => {
        setTimer((prev) => prev - 1)
      }, 1000)
    }
    return () => {
      if (interval) clearInterval(interval)
    }
  }, [timer])

  // Reset internal fields when modal is opened/closed
  useEffect(() => {
    if (isOpen) {
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setErrorMsg(null)
      setSuccessMsg(null)
      setOtpStep(1)
      setOtpCode('')
      setOtpNewPassword('')
      setOtpConfirmPassword('')
      setMode('change')
    }
  }, [isOpen])

  if (!isOpen) return null

  // 1. Direct Password Change Submission
  const handleDirectChange = async (e) => {
    e.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)

    if (!newPassword) {
      setErrorMsg('Please enter your new password.')
      return
    }

    if (newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters long.')
      return
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('New passwords do not match. Please verify and re-enter.')
      return
    }

    setIsLoading(true)
    try {
      const res = await changePasswordApi({
        userId: currentUser?.id,
        currentPassword: currentPassword.trim(),
        newPassword: newPassword.trim(),
      })

      if (res.status === true || res.status === 'true') {
        setSuccessMsg(res.message || 'Password successfully updated!')
        setTimeout(() => {
          if (onSuccess) onSuccess()
          onClose()
        }, 1500)
      } else {
        setErrorMsg(res.message || 'Failed to update password. Please check your current password.')
      }
    } catch (err) {
      setErrorMsg(err.message || 'An error occurred while updating your password.')
    } finally {
      setIsLoading(false)
    }
  }

  // 2. Dispatch OTP for Reset
  const handleSendOtp = async (e) => {
    if (e) e.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)

    const targetId = identifier.trim()
    if (!targetId) {
      setErrorMsg('Registered email or mobile number is required.')
      return
    }

    setIsLoading(true)
    try {
      const res = await sendForgotPasswordOtpApi(targetId)
      if (res.status === true || res.status === 'true') {
        setOtpStep(2)
        setTimer(60)
        setSuccessMsg(res.message || `Verification code sent to ${targetId}`)
      } else {
        setErrorMsg(res.message || 'Failed to dispatch verification code.')
      }
    } catch (err) {
      setErrorMsg(err.message || 'Network error sending verification code.')
    } finally {
      setIsLoading(false)
    }
  }

  // 3. Verify OTP & Set New Password
  const handleResetWithOtp = async (e) => {
    e.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)

    if (!otpCode || otpCode.trim().length < 4) {
      setErrorMsg('Please enter the verification OTP.')
      return
    }

    if (!otpNewPassword || otpNewPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters long.')
      return
    }

    if (otpNewPassword !== otpConfirmPassword) {
      setErrorMsg('New passwords do not match.')
      return
    }

    setIsLoading(true)
    try {
      const res = await resetPasswordWithOtpApi({
        identifier: identifier.trim(),
        newPassword: otpNewPassword.trim(),
        otp: otpCode.trim(),
      })

      if (res.status === true || res.status === 'true') {
        setSuccessMsg(res.message || 'Password successfully reset!')
        setTimeout(() => {
          if (onSuccess) onSuccess()
          onClose()
        }, 1500)
      } else {
        setErrorMsg(res.message || 'Failed to reset password. Please verify the code.')
      }
    } catch (err) {
      setErrorMsg(err.message || 'An error occurred while resetting your password.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="relative bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-neutral-100 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative bg-gradient-to-br from-[#24212A] to-[#3a3543] p-5 sm:p-6 text-white overflow-hidden">
          {/* Subtle Decorative Glow */}
          <div className="absolute -top-10 -right-10 w-28 h-28 bg-[#D6007A]/30 rounded-full blur-xl pointer-events-none" />

          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center text-pink-300 border border-white/10 shadow-xs">
                <KeyRound className="w-5 h-5 text-pink-300" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold tracking-tight text-white leading-tight">
                  Password & Security
                </h3>
                <p className="text-xs text-neutral-300 mt-0.5">
                  Update your account access credentials
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="grid grid-cols-2 gap-1.5 mt-5 bg-white/10 p-1 rounded-2xl backdrop-blur-xs border border-white/10">
            <button
              type="button"
              onClick={() => {
                setMode('change')
                setErrorMsg(null)
                setSuccessMsg(null)
              }}
              className={`py-1.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                mode === 'change'
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-300 hover:text-white'
              }`}
            >
              Change Password
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('otp')
                setErrorMsg(null)
                setSuccessMsg(null)
              }}
              className={`py-1.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                mode === 'otp'
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-300 hover:text-white'
              }`}
            >
              Reset with OTP
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Feedback Messages */}
          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2.5 animate-in fade-in">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2.5 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Mode 1: Direct Password Change */}
          {mode === 'change' && (
            <form onSubmit={handleDirectChange} className="space-y-4">
              {/* Current Password Field */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-neutral-700">
                    Current Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('otp')
                      setErrorMsg(null)
                      setSuccessMsg(null)
                    }}
                    className="text-[11px] font-bold text-[#D6007A] hover:text-[#C00078] transition-colors cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showCurrent ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className="w-full pl-10 pr-10 py-2.5 text-xs bg-neutral-50 border border-neutral-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#D6007A]/20 focus:border-[#D6007A] transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent(!showCurrent)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-neutral-400 hover:text-neutral-700 cursor-pointer"
                  >
                    {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* New Password Field */}
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                  New Password <span className="text-[#D6007A]">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <input
                    type={showNew ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full pl-10 pr-10 py-2.5 text-xs bg-neutral-50 border border-neutral-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#D6007A]/20 focus:border-[#D6007A] transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew(!showNew)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-neutral-400 hover:text-neutral-700 cursor-pointer"
                  >
                    {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Confirm New Password Field */}
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                  Confirm New Password <span className="text-[#D6007A]">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    className="w-full pl-10 pr-10 py-2.5 text-xs bg-neutral-50 border border-neutral-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#D6007A]/20 focus:border-[#D6007A] transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-neutral-400 hover:text-neutral-700 cursor-pointer"
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 px-4 bg-gradient-to-r from-[#D6007A] to-[#A8005F] hover:from-[#C00078] hover:to-[#900050] text-white text-xs font-bold rounded-2xl shadow-md shadow-[#D6007A]/20 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Updating Password...</span>
                    </>
                  ) : (
                    <>
                      <span>Save New Password</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* Mode 2: Reset with OTP */}
          {mode === 'otp' && (
            <div className="space-y-4">
              {otpStep === 1 && (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                      Registered Email or Mobile
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
                        {identifier.includes('@') ? (
                          <Mail className="w-4 h-4" />
                        ) : (
                          <Smartphone className="w-4 h-4" />
                        )}
                      </div>
                      <input
                        type="text"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="e.g. yourname@example.com or 9876543210"
                        className="w-full pl-10 pr-4 py-2.5 text-xs bg-neutral-50 border border-neutral-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#D6007A]/20 focus:border-[#D6007A] transition-all"
                      />
                    </div>
                    <p className="text-[11px] text-neutral-400 mt-1.5">
                      We will dispatch a secure 4-digit verification code to verify your identity.
                    </p>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-3 px-4 bg-gradient-to-r from-[#D6007A] to-[#A8005F] hover:from-[#C00078] hover:to-[#900050] text-white text-xs font-bold rounded-2xl shadow-md shadow-[#D6007A]/20 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Sending Verification Code...</span>
                        </>
                      ) : (
                        <>
                          <span>Send Verification OTP</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {otpStep === 2 && (
                <form onSubmit={handleResetWithOtp} className="space-y-4">
                  {/* OTP Code */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-neutral-700">
                        Verification Code (OTP)
                      </label>
                      <button
                        type="button"
                        disabled={timer > 0 || isLoading}
                        onClick={handleSendOtp}
                        className={`text-[11px] font-bold cursor-pointer ${
                          timer > 0
                            ? 'text-neutral-400 cursor-not-allowed'
                            : 'text-[#D6007A] hover:text-[#C00078]'
                        }`}
                      >
                        {timer > 0 ? `Resend in ${timer}s` : 'Resend Code'}
                      </button>
                    </div>
                    <input
                      type="text"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="Enter 4 or 6-digit OTP"
                      className="w-full px-4 py-2.5 text-center tracking-widest text-sm font-bold bg-neutral-50 border border-neutral-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#D6007A]/20 focus:border-[#D6007A] transition-all"
                    />
                  </div>

                  {/* New Password */}
                  <div>
                    <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                      New Password <span className="text-[#D6007A]">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
                        <KeyRound className="w-4 h-4" />
                      </div>
                      <input
                        type={showOtpNew ? 'text' : 'password'}
                        value={otpNewPassword}
                        onChange={(e) => setOtpNewPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        className="w-full pl-10 pr-10 py-2.5 text-xs bg-neutral-50 border border-neutral-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#D6007A]/20 focus:border-[#D6007A] transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowOtpNew(!showOtpNew)}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-neutral-400 hover:text-neutral-700 cursor-pointer"
                      >
                        {showOtpNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Confirm New Password */}
                  <div>
                    <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                      Confirm New Password <span className="text-[#D6007A]">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <input
                        type={showOtpConfirm ? 'text' : 'password'}
                        value={otpConfirmPassword}
                        onChange={(e) => setOtpConfirmPassword(e.target.value)}
                        placeholder="Re-enter your new password"
                        className="w-full pl-10 pr-10 py-2.5 text-xs bg-neutral-50 border border-neutral-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#D6007A]/20 focus:border-[#D6007A] transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowOtpConfirm(!showOtpConfirm)}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-neutral-400 hover:text-neutral-700 cursor-pointer"
                      >
                        {showOtpConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-3 px-4 bg-gradient-to-r from-[#D6007A] to-[#A8005F] hover:from-[#C00078] hover:to-[#900050] text-white text-xs font-bold rounded-2xl shadow-md shadow-[#D6007A]/20 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Verifying & Setting Password...</span>
                        </>
                      ) : (
                        <>
                          <span>Reset & Apply Password</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

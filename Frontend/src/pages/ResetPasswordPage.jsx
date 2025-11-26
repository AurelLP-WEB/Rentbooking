// ResetPasswordPage.jsx
import React from 'react';
import CardAuth from '../components/CardAuth'; // default import
import ResetPasswordForm from '../components/ResetPasswordForm';



export const ResetPasswordPage = () => {
  return (
    <CardAuth
      title="Reset Password"
      description="Please enter the email address that you used to register, and we will send you a link to reset your password via Email."
    >
      <ResetPasswordForm signInLink="/sign-in-form" />
    </CardAuth>
  );
};

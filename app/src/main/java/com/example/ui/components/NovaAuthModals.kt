package com.example.ui.components

import android.app.DatePickerDialog
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.R
import com.example.auth.AuthApiClient
import com.example.localization.AppLanguage
import com.example.localization.AuthSuiteCopy
import com.example.ui.theme.InterFontFamily
import com.example.ui.theme.JetBrainsMonoFamily
import kotlinx.coroutines.delay
import java.util.Calendar
import java.util.Locale

private val ModalBluePrimary = Color(0xFF1D8CFF)
private val ModalBlueHover = Color(0xFF0A84FF)
private val ModalGoldAccentDark = Color(0xFFF5B731)
private val ModalGoldAccentLight = Color(0xFFB46900)
private val ModalErrorRed = Color(0xFFFF453A)
private val ModalSuccessGreen = Color(0xFF34D399)

@Composable
private fun NovaAuthDialogShell(
    language: AppLanguage,
    isDarkMode: Boolean,
    title: String,
    subtitle: String,
    dismissable: Boolean = true,
    onDismiss: () -> Unit,
    content: @Composable () -> Unit
) {
    val bgColor = if (isDarkMode) Color(0xFF151924) else Color(0xFFFFFFFF)
    val borderColor = if (isDarkMode) Color.White.copy(alpha = 0.14f) else Color(0xFFD5DCEB)
    val titleColor = if (isDarkMode) Color.White else Color(0xFF0E1736)
    val subColor = if (isDarkMode) Color(0xFFB8C4DC) else Color(0xFF465373)
    val layoutDir = if (language.isRtl) LayoutDirection.Rtl else LayoutDirection.Ltr

    Dialog(
        onDismissRequest = { if (dismissable) onDismiss() },
        properties = DialogProperties(
            usePlatformDefaultWidth = false,
            dismissOnBackPress = dismissable,
            dismissOnClickOutside = dismissable
        )
    ) {
        CompositionLocalProvider(LocalLayoutDirection provides layoutDir) {
            Surface(
                shape = RoundedCornerShape(24.dp),
                color = bgColor,
                border = BorderStroke(1.dp, borderColor),
                shadowElevation = 24.dp,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 16.dp)
                    .widthIn(max = 420.dp)
                    .imePadding()
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                        .padding(horizontal = 22.dp, vertical = 20.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        if (dismissable) {
                            IconButton(
                                onClick = onDismiss,
                                modifier = Modifier
                                    .minimumInteractiveComponentSize()
                                    .testTag("auth_modal_close_button")
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Close,
                                    contentDescription = "Close",
                                    tint = subColor
                                )
                            }
                        } else {
                            Spacer(modifier = Modifier.size(48.dp))
                        }

                        Text(
                            text = title,
                            fontFamily = InterFontFamily,
                            fontWeight = FontWeight.Bold,
                            fontSize = 20.sp,
                            color = titleColor,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.weight(1f)
                        )

                        Spacer(modifier = Modifier.size(48.dp))
                    }

                    Spacer(modifier = Modifier.height(4.dp))

                    Text(
                        text = subtitle,
                        fontFamily = InterFontFamily,
                        fontSize = 13.5.sp,
                        lineHeight = 20.sp,
                        color = subColor,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth()
                    )

                    Spacer(modifier = Modifier.height(18.dp))
                    content()
                }
            }
        }
    }
}

@Composable
private fun AuthErrorBox(message: String?, isDarkMode: Boolean) {
    if (message.isNullOrBlank()) return
    Spacer(modifier = Modifier.height(10.dp))
    Surface(
        shape = RoundedCornerShape(14.dp),
        color = ModalErrorRed.copy(alpha = 0.14f),
        border = BorderStroke(1.dp, ModalErrorRed.copy(alpha = 0.40f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Text(
            text = message,
            fontFamily = InterFontFamily,
            fontSize = 13.sp,
            lineHeight = 18.sp,
            color = if (isDarkMode) Color(0xFFFFB3AE) else Color(0xFFD70015),
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)
        )
    }
}

@Composable
private fun AuthSuccessBox(message: String?, isDarkMode: Boolean) {
    if (message.isNullOrBlank()) return
    Spacer(modifier = Modifier.height(10.dp))
    Surface(
        shape = RoundedCornerShape(14.dp),
        color = ModalSuccessGreen.copy(alpha = 0.14f),
        border = BorderStroke(1.dp, ModalSuccessGreen.copy(alpha = 0.45f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Text(
            text = message,
            fontFamily = InterFontFamily,
            fontSize = 13.sp,
            lineHeight = 18.sp,
            color = if (isDarkMode) Color(0xFF6EE7B7) else Color(0xFF047857),
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)
        )
    }
}

@Composable
private fun AuthPasswordField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    isDarkMode: Boolean,
    showDesc: String,
    hideDesc: String,
    testTag: String
) {
    var visible by remember { mutableStateOf(false) }
    val textColor = if (isDarkMode) Color.White else Color(0xFF0E1736)
    val borderColor = if (isDarkMode) Color.White.copy(alpha = 0.16f) else Color(0xFFD5DCEB)
    val iconColor = if (isDarkMode) Color(0xFF94A3B8) else Color(0xFF64748B)

    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        label = { Text(label, fontFamily = InterFontFamily, fontSize = 13.sp) },
        singleLine = true,
        visualTransformation = if (visible) VisualTransformation.None else PasswordVisualTransformation(),
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
        trailingIcon = {
            IconButton(
                onClick = { visible = !visible },
                modifier = Modifier.minimumInteractiveComponentSize()
            ) {
                Icon(
                    imageVector = if (visible) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                    contentDescription = if (visible) hideDesc else showDesc,
                    tint = iconColor
                )
            }
        },
        shape = RoundedCornerShape(14.dp),
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = ModalBluePrimary,
            unfocusedBorderColor = borderColor,
            focusedTextColor = textColor,
            unfocusedTextColor = textColor,
            focusedContainerColor = if (isDarkMode) Color(0xFF0E1119) else Color(0xFFF6F8FC),
            unfocusedContainerColor = if (isDarkMode) Color(0xFF0E1119) else Color(0xFFF6F8FC)
        ),
        modifier = Modifier
            .fillMaxWidth()
            .testTag(testTag)
    )
}

@Composable
private fun authTextFieldColors(isDarkMode: Boolean) = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = ModalBluePrimary,
    unfocusedBorderColor = if (isDarkMode) Color.White.copy(alpha = 0.16f) else Color(0xFFD5DCEB),
    focusedTextColor = if (isDarkMode) Color.White else Color(0xFF0E1736),
    unfocusedTextColor = if (isDarkMode) Color.White else Color(0xFF0E1736),
    focusedContainerColor = if (isDarkMode) Color(0xFF0E1119) else Color(0xFFF6F8FC),
    unfocusedContainerColor = if (isDarkMode) Color(0xFF0E1119) else Color(0xFFF6F8FC)
)

@Composable
fun SignInModalDialog(
    language: AppLanguage,
    copy: AuthSuiteCopy,
    isDarkMode: Boolean,
    isLoading: Boolean,
    errorMessage: String?,
    successMessage: String?,
    onDismiss: () -> Unit,
    onSubmitSignIn: (identifier: String, password: String) -> Unit,
    onOpenForgotPassword: () -> Unit,
    onOpenCreateAccount: () -> Unit,
    onContinueWithGoogle: () -> Unit
) {
    var identifier by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    val goldColor = if (isDarkMode) ModalGoldAccentDark else ModalGoldAccentLight
    val mutedColor = if (isDarkMode) Color(0xFF94A3B8) else Color(0xFF64748B)
    val dividerColor = if (isDarkMode) Color.White.copy(alpha = 0.14f) else Color(0xFFD5DCEB)

    NovaAuthDialogShell(
        language = language,
        isDarkMode = isDarkMode,
        title = copy.signInTitle,
        subtitle = copy.signInSubtitle,
        dismissable = !isLoading,
        onDismiss = onDismiss
    ) {
        OutlinedTextField(
            value = identifier,
            onValueChange = { if (it.length <= 120) identifier = it },
            label = { Text(copy.usernameOrEmail, fontFamily = InterFontFamily, fontSize = 13.sp) },
            singleLine = true,
            shape = RoundedCornerShape(14.dp),
            colors = authTextFieldColors(isDarkMode),
            modifier = Modifier
                .fillMaxWidth()
                .testTag("signin_identifier_input")
        )

        Spacer(modifier = Modifier.height(12.dp))

        AuthPasswordField(
            value = password,
            onValueChange = { if (it.length <= 128) password = it },
            label = copy.password,
            isDarkMode = isDarkMode,
            showDesc = copy.showPassword,
            hideDesc = copy.hidePassword,
            testTag = "signin_password_input"
        )

        Box(
            modifier = Modifier.fillMaxWidth(),
            contentAlignment = Alignment.CenterEnd
        ) {
            TextButton(
                onClick = onOpenForgotPassword,
                enabled = !isLoading,
                modifier = Modifier
                    .heightIn(min = 48.dp)
                    .testTag("signin_forgot_password_link")
            ) {
                Text(
                    text = copy.forgotPasswordLink,
                    fontFamily = InterFontFamily,
                    fontSize = 12.5.sp,
                    color = ModalBluePrimary
                )
            }
        }

        AuthErrorBox(errorMessage, isDarkMode)
        AuthSuccessBox(successMessage, isDarkMode)

        Spacer(modifier = Modifier.height(10.dp))

        Button(
            onClick = { onSubmitSignIn(identifier.trim(), password) },
            enabled = !isLoading,
            shape = RoundedCornerShape(14.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = ModalBluePrimary,
                contentColor = Color.White
            ),
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp)
                .testTag("signin_submit_button")
        ) {
            if (isLoading) {
                CircularProgressIndicator(
                    modifier = Modifier.size(20.dp),
                    strokeWidth = 2.dp,
                    color = Color.White
                )
            } else {
                Text(
                    text = copy.signInTitle,
                    fontFamily = InterFontFamily,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 15.sp
                )
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        TextButton(
            onClick = onOpenCreateAccount,
            enabled = !isLoading,
            modifier = Modifier
                .heightIn(min = 48.dp)
                .testTag("signin_create_account_link")
        ) {
            Text(
                text = copy.createAccountLink,
                fontFamily = InterFontFamily,
                fontWeight = FontWeight.SemiBold,
                fontSize = 13.5.sp,
                color = goldColor
            )
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            HorizontalDivider(modifier = Modifier.weight(1f), color = dividerColor)
            Text(
                text = copy.orDivider,
                fontFamily = InterFontFamily,
                fontSize = 11.5.sp,
                fontWeight = FontWeight.SemiBold,
                color = mutedColor,
                modifier = Modifier.padding(horizontal = 12.dp)
            )
            HorizontalDivider(modifier = Modifier.weight(1f), color = dividerColor)
        }

        Spacer(modifier = Modifier.height(4.dp))

        Surface(
            shape = RoundedCornerShape(14.dp),
            color = if (isDarkMode) Color.White else Color(0xFFF8FAFC),
            border = BorderStroke(1.dp, Color(0xFFD5DCEB)),
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp)
                .clip(RoundedCornerShape(14.dp))
                .clickable(enabled = !isLoading) { onContinueWithGoogle() }
                .testTag("google_sign_in_button")
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center
            ) {
                Image(
                    painter = painterResource(R.drawable.ic_google_g),
                    contentDescription = null,
                    modifier = Modifier.size(20.dp)
                )
                Spacer(modifier = Modifier.width(10.dp))
                Text(
                    text = copy.continueWithGoogle,
                    fontFamily = InterFontFamily,
                    fontWeight = FontWeight.Medium,
                    fontSize = 14.sp,
                    color = Color(0xFF1F1F1F)
                )
            }
        }
    }
}

@Composable
fun CreateAccountModalDialog(
    language: AppLanguage,
    copy: AuthSuiteCopy,
    isDarkMode: Boolean,
    isLoading: Boolean,
    errorMessage: String?,
    termsLabel: String,
    privacyLabel: String,
    onDismiss: () -> Unit,
    onOpenTerms: () -> Unit,
    onOpenPrivacy: () -> Unit,
    onOpenSignIn: () -> Unit,
    onSubmitRegister: (
        fullName: String,
        username: String,
        email: String,
        dobIso: String,
        password: String,
        confirmPassword: String,
        promoCode: String,
        acceptedTerms: Boolean
    ) -> Unit
) {
    val context = LocalContext.current
    var fullName by remember { mutableStateOf("") }
    var username by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var dobIso by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var confirmPassword by remember { mutableStateOf("") }
    var promoCode by remember { mutableStateOf("") }
    var acceptedTerms by remember { mutableStateOf(false) }

    val textColor = if (isDarkMode) Color.White else Color(0xFF0E1736)
    val subColor = if (isDarkMode) Color(0xFFB8C4DC) else Color(0xFF465373)
    val borderColor = if (isDarkMode) Color.White.copy(alpha = 0.16f) else Color(0xFFD5DCEB)

    fun showDobPicker() {
        val cal = Calendar.getInstance()
        val maxYear = cal.get(Calendar.YEAR) - 18
        val initY = dobIso.split("-").getOrNull(0)?.toIntOrNull() ?: maxYear
        val initM = (dobIso.split("-").getOrNull(1)?.toIntOrNull() ?: 1) - 1
        val initD = dobIso.split("-").getOrNull(2)?.toIntOrNull() ?: 1
        DatePickerDialog(context, { _, y, m, d ->
            dobIso = String.format(Locale.US, "%04d-%02d-%02d", y, m + 1, d)
        }, initY, initM, initD).apply {
            datePicker.maxDate = System.currentTimeMillis()
        }.show()
    }

    NovaAuthDialogShell(
        language = language,
        isDarkMode = isDarkMode,
        title = copy.registerTitle,
        subtitle = copy.registerSubtitle,
        dismissable = !isLoading,
        onDismiss = onDismiss
    ) {
        OutlinedTextField(
            value = fullName,
            onValueChange = { if (it.length <= 60) fullName = it },
            label = { Text(copy.fullName, fontFamily = InterFontFamily, fontSize = 13.sp) },
            singleLine = true,
            shape = RoundedCornerShape(14.dp),
            colors = authTextFieldColors(isDarkMode),
            modifier = Modifier
                .fillMaxWidth()
                .testTag("register_fullname_input")
        )
        Spacer(modifier = Modifier.height(10.dp))

        OutlinedTextField(
            value = username,
            onValueChange = { if (it.length <= 32) username = it },
            label = { Text(copy.username, fontFamily = InterFontFamily, fontSize = 13.sp) },
            singleLine = true,
            shape = RoundedCornerShape(14.dp),
            colors = authTextFieldColors(isDarkMode),
            modifier = Modifier
                .fillMaxWidth()
                .testTag("register_username_input")
        )
        Spacer(modifier = Modifier.height(10.dp))

        OutlinedTextField(
            value = email,
            onValueChange = { if (it.length <= 120) email = it },
            label = { Text(copy.emailAddress, fontFamily = InterFontFamily, fontSize = 13.sp) },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
            shape = RoundedCornerShape(14.dp),
            colors = authTextFieldColors(isDarkMode),
            modifier = Modifier
                .fillMaxWidth()
                .testTag("register_email_input")
        )
        Spacer(modifier = Modifier.height(10.dp))

        Surface(
            shape = RoundedCornerShape(14.dp),
            color = if (isDarkMode) Color(0xFF0E1119) else Color(0xFFF6F8FC),
            border = BorderStroke(1.dp, borderColor),
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 52.dp)
                .clip(RoundedCornerShape(14.dp))
                .clickable(enabled = !isLoading) { showDobPicker() }
                .testTag("register_dob_picker")
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column {
                    Text(
                        text = copy.dateOfBirth,
                        fontFamily = InterFontFamily,
                        fontSize = 11.5.sp,
                        color = subColor
                    )
                    Text(
                        text = dobIso.ifBlank { copy.dateOfBirthPlaceholder },
                        fontFamily = JetBrainsMonoFamily,
                        fontSize = 14.sp,
                        color = if (dobIso.isNotBlank()) textColor else subColor
                    )
                }
                Icon(
                    imageVector = Icons.Rounded.CalendarMonth,
                    contentDescription = copy.dateOfBirth,
                    tint = ModalBluePrimary
                )
            }
        }
        Spacer(modifier = Modifier.height(10.dp))

        AuthPasswordField(
            value = password,
            onValueChange = { if (it.length <= 128) password = it },
            label = copy.password,
            isDarkMode = isDarkMode,
            showDesc = copy.showPassword,
            hideDesc = copy.hidePassword,
            testTag = "register_password_input"
        )
        Spacer(modifier = Modifier.height(10.dp))

        AuthPasswordField(
            value = confirmPassword,
            onValueChange = { if (it.length <= 128) confirmPassword = it },
            label = copy.confirmPassword,
            isDarkMode = isDarkMode,
            showDesc = copy.showPassword,
            hideDesc = copy.hidePassword,
            testTag = "register_confirm_password_input"
        )
        Spacer(modifier = Modifier.height(10.dp))

        OutlinedTextField(
            value = promoCode,
            onValueChange = { if (it.length <= 24) promoCode = it.uppercase() },
            label = { Text(copy.promoOptional, fontFamily = InterFontFamily, fontSize = 13.sp) },
            singleLine = true,
            shape = RoundedCornerShape(14.dp),
            colors = authTextFieldColors(isDarkMode),
            modifier = Modifier
                .fillMaxWidth()
                .testTag("register_promo_input")
        )
        Spacer(modifier = Modifier.height(10.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Checkbox(
                checked = acceptedTerms,
                onCheckedChange = { acceptedTerms = it },
                colors = CheckboxDefaults.colors(checkedColor = ModalBluePrimary),
                modifier = Modifier.testTag("register_terms_checkbox")
            )
            Column {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = "${copy.termsAgreePrefix} ",
                        fontFamily = InterFontFamily,
                        fontSize = 12.sp,
                        color = subColor
                    )
                    Text(
                        text = termsLabel,
                        fontFamily = InterFontFamily,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        textDecoration = TextDecoration.Underline,
                        color = ModalBluePrimary,
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .clickable { onOpenTerms() }
                    )
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = "${copy.andWord} ",
                        fontFamily = InterFontFamily,
                        fontSize = 12.sp,
                        color = subColor
                    )
                    Text(
                        text = privacyLabel,
                        fontFamily = InterFontFamily,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        textDecoration = TextDecoration.Underline,
                        color = ModalBluePrimary,
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .clickable { onOpenPrivacy() }
                    )
                }
            }
        }

        AuthErrorBox(errorMessage, isDarkMode)

        Spacer(modifier = Modifier.height(12.dp))

        Button(
            onClick = {
                onSubmitRegister(
                    fullName,
                    username,
                    email,
                    dobIso,
                    password,
                    confirmPassword,
                    promoCode,
                    acceptedTerms
                )
            },
            enabled = !isLoading,
            shape = RoundedCornerShape(14.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = ModalBluePrimary,
                contentColor = Color.White
            ),
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp)
                .testTag("register_submit_button")
        ) {
            if (isLoading) {
                CircularProgressIndicator(
                    modifier = Modifier.size(20.dp),
                    strokeWidth = 2.dp,
                    color = Color.White
                )
            } else {
                Text(
                    text = copy.createAccountBtn,
                    fontFamily = InterFontFamily,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 15.sp
                )
            }
        }

        Spacer(modifier = Modifier.height(6.dp))

        TextButton(
            onClick = onOpenSignIn,
            enabled = !isLoading,
            modifier = Modifier
                .heightIn(min = 48.dp)
                .testTag("register_have_account_link")
        ) {
            Text(
                text = copy.haveAccountLink,
                fontFamily = InterFontFamily,
                fontSize = 13.sp,
                color = subColor
            )
        }
    }
}

@Composable
private fun SixDigitOtpBoxes(
    digits: MutableList<String>,
    isDarkMode: Boolean,
    testTagPrefix: String
) {
    val requesters = remember { List(6) { FocusRequester() } }
    val boxBg = if (isDarkMode) Color(0xFF0E1119) else Color(0xFFF6F8FC)
    val boxBorder = if (isDarkMode) Color.White.copy(alpha = 0.22f) else Color(0xFFD5DCEB)
    val textColor = if (isDarkMode) Color.White else Color(0xFF0E1736)

    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
            verticalAlignment = Alignment.CenterVertically
        ) {
            for (i in 0 until 6) {
                val valChar = digits.getOrElse(i) { "" }
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .weight(1f)
                        .height(54.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(boxBg)
                ) {
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = Color.Transparent,
                        border = BorderStroke(
                            width = if (valChar.isNotEmpty()) 1.5.dp else 1.dp,
                            color = if (valChar.isNotEmpty()) ModalBluePrimary else boxBorder
                        ),
                        modifier = Modifier.fillMaxWidth().height(54.dp)
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            BasicTextField(
                                value = valChar,
                                onValueChange = { raw ->
                                    val clean = raw.filter { it.isDigit() }
                                    if (clean.length > 1) {
                                        // Handle pasted 6-digit code
                                        clean.take(6).forEachIndexed { idx, ch ->
                                            digits[idx] = ch.toString()
                                        }
                                        val nextIdx = (clean.length).coerceAtMost(5)
                                        requesters[nextIdx].requestFocus()
                                    } else {
                                        digits[i] = clean
                                        if (clean.isNotEmpty() && i < 5) {
                                            requesters[i + 1].requestFocus()
                                        }
                                    }
                                },
                                singleLine = true,
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                cursorBrush = SolidColor(ModalBluePrimary),
                                textStyle = TextStyle(
                                    fontFamily = JetBrainsMonoFamily,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 20.sp,
                                    color = textColor,
                                    textAlign = TextAlign.Center
                                ),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .focusRequester(requesters[i])
                                    .onPreviewKeyEvent { ev ->
                                        if (ev.type == KeyEventType.KeyDown && ev.key == Key.Backspace && digits[i].isEmpty() && i > 0) {
                                            requesters[i - 1].requestFocus()
                                            digits[i - 1] = ""
                                            true
                                        } else {
                                            false
                                        }
                                    }
                                    .testTag("${testTagPrefix}_$i")
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun OtpVerificationModalDialog(
    language: AppLanguage,
    copy: AuthSuiteCopy,
    isDarkMode: Boolean,
    email: String,
    isLoading: Boolean,
    errorMessage: String?,
    onDismiss: () -> Unit,
    onBack: () -> Unit,
    onVerifyOtp: (String) -> Unit,
    onResendOtp: () -> Unit
) {
    val digits = remember { mutableStateListOf("", "", "", "", "", "") }
    var cooldown by remember { mutableIntStateOf(60) }

    LaunchedEffect(cooldown) {
        if (cooldown > 0) {
            delay(1000L)
            cooldown -= 1
        }
    }

    NovaAuthDialogShell(
        language = language,
        isDarkMode = isDarkMode,
        title = copy.otpTitle,
        subtitle = copy.otpMessage,
        dismissable = !isLoading,
        onDismiss = onDismiss
    ) {
        Surface(
            shape = RoundedCornerShape(50),
            color = ModalBluePrimary.copy(alpha = 0.14f),
            border = BorderStroke(1.dp, ModalBluePrimary.copy(alpha = 0.35f))
        ) {
            Text(
                text = email,
                fontFamily = JetBrainsMonoFamily,
                fontSize = 12.5.sp,
                color = ModalBluePrimary,
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp)
            )
        }

        Spacer(modifier = Modifier.height(18.dp))

        SixDigitOtpBoxes(
            digits = digits,
            isDarkMode = isDarkMode,
            testTagPrefix = "register_otp_box"
        )

        AuthErrorBox(errorMessage, isDarkMode)

        Spacer(modifier = Modifier.height(16.dp))

        Button(
            onClick = { onVerifyOtp(digits.joinToString("")) },
            enabled = !isLoading,
            shape = RoundedCornerShape(14.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = ModalBluePrimary,
                contentColor = Color.White
            ),
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp)
                .testTag("otp_verify_submit_button")
        ) {
            if (isLoading) {
                CircularProgressIndicator(
                    modifier = Modifier.size(20.dp),
                    strokeWidth = 2.dp,
                    color = Color.White
                )
            } else {
                Text(
                    text = copy.otpVerifyBtn,
                    fontFamily = InterFontFamily,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 15.sp
                )
            }
        }

        Spacer(modifier = Modifier.height(8.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            TextButton(
                onClick = onBack,
                enabled = !isLoading,
                modifier = Modifier.heightIn(min = 48.dp)
            ) {
                Text(
                    text = copy.otpBackBtn,
                    fontFamily = InterFontFamily,
                    fontSize = 13.sp,
                    color = if (isDarkMode) Color(0xFFB8C4DC) else Color(0xFF465373)
                )
            }

            TextButton(
                onClick = {
                    if (cooldown == 0) {
                        cooldown = 60
                        onResendOtp()
                    }
                },
                enabled = !isLoading && cooldown == 0,
                modifier = Modifier
                    .heightIn(min = 48.dp)
                    .testTag("otp_resend_button")
            ) {
                Text(
                    text = if (cooldown > 0) copy.otpResendIn(cooldown) else copy.otpResendBtn,
                    fontFamily = InterFontFamily,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 13.sp,
                    color = if (cooldown > 0) Color(0xFF94A3B8) else ModalBluePrimary
                )
            }
        }
    }
}

@Composable
fun ForgotPasswordModalDialog(
    language: AppLanguage,
    copy: AuthSuiteCopy,
    isDarkMode: Boolean,
    step: Int, // 1 = email, 2 = otp, 3 = new password
    email: String,
    isLoading: Boolean,
    errorMessage: String?,
    onDismiss: () -> Unit,
    onBack: () -> Unit,
    onRequestOtp: (String) -> Unit,
    onVerifyOtp: (String) -> Unit,
    onSaveNewPassword: (newPass: String, confirmPass: String) -> Unit
) {
    var emailInput by remember(email) { mutableStateOf(email) }
    val digits = remember { mutableStateListOf("", "", "", "", "", "") }
    var newPass by remember { mutableStateOf("") }
    var confirmPass by remember { mutableStateOf("") }
    var cooldown by remember(step) { mutableIntStateOf(if (step == 2) 60 else 0) }

    LaunchedEffect(cooldown) {
        if (cooldown > 0) {
            delay(1000L)
            cooldown -= 1
        }
    }

    val subText = when (step) {
        1 -> copy.forgotStep1Sub
        2 -> copy.forgotStep2Sub
        else -> copy.forgotStep3Sub
    }

    NovaAuthDialogShell(
        language = language,
        isDarkMode = isDarkMode,
        title = copy.forgotTitle,
        subtitle = subText,
        dismissable = !isLoading,
        onDismiss = onDismiss
    ) {
        when (step) {
            1 -> {
                OutlinedTextField(
                    value = emailInput,
                    onValueChange = { if (it.length <= 120) emailInput = it },
                    label = { Text(copy.emailAddress, fontFamily = InterFontFamily, fontSize = 13.sp) },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                    shape = RoundedCornerShape(14.dp),
                    colors = authTextFieldColors(isDarkMode),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("forgot_email_input")
                )
                AuthErrorBox(errorMessage, isDarkMode)
                Spacer(modifier = Modifier.height(14.dp))
                Button(
                    onClick = { onRequestOtp(emailInput.trim()) },
                    enabled = !isLoading,
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = ModalBluePrimary, contentColor = Color.White),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp)
                        .testTag("forgot_send_otp_button")
                ) {
                    if (isLoading) {
                        CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp, color = Color.White)
                    } else {
                        Text(copy.forgotSendBtn, fontFamily = InterFontFamily, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                    }
                }
            }

            2 -> {
                Surface(
                    shape = RoundedCornerShape(50),
                    color = ModalBluePrimary.copy(alpha = 0.14f),
                    border = BorderStroke(1.dp, ModalBluePrimary.copy(alpha = 0.35f))
                ) {
                    Text(
                        text = email,
                        fontFamily = JetBrainsMonoFamily,
                        fontSize = 12.5.sp,
                        color = ModalBluePrimary,
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp)
                    )
                }
                Spacer(modifier = Modifier.height(16.dp))
                SixDigitOtpBoxes(
                    digits = digits,
                    isDarkMode = isDarkMode,
                    testTagPrefix = "forgot_otp_box"
                )
                AuthErrorBox(errorMessage, isDarkMode)
                Spacer(modifier = Modifier.height(14.dp))
                Button(
                    onClick = { onVerifyOtp(digits.joinToString("")) },
                    enabled = !isLoading,
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = ModalBluePrimary, contentColor = Color.White),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp)
                        .testTag("forgot_verify_otp_button")
                ) {
                    if (isLoading) {
                        CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp, color = Color.White)
                    } else {
                        Text(copy.otpVerifyBtn, fontFamily = InterFontFamily, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                    }
                }
                Spacer(modifier = Modifier.height(6.dp))
                TextButton(
                    onClick = {
                        if (cooldown == 0) {
                            cooldown = 60
                            onRequestOtp(email)
                        }
                    },
                    enabled = !isLoading && cooldown == 0,
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Text(
                        text = if (cooldown > 0) copy.otpResendIn(cooldown) else copy.otpResendBtn,
                        fontFamily = InterFontFamily,
                        fontSize = 13.sp,
                        color = if (cooldown > 0) Color(0xFF94A3B8) else ModalBluePrimary
                    )
                }
            }

            else -> {
                AuthPasswordField(
                    value = newPass,
                    onValueChange = { if (it.length <= 128) newPass = it },
                    label = copy.newPassword,
                    isDarkMode = isDarkMode,
                    showDesc = copy.showPassword,
                    hideDesc = copy.hidePassword,
                    testTag = "forgot_new_password_input"
                )
                Spacer(modifier = Modifier.height(10.dp))
                AuthPasswordField(
                    value = confirmPass,
                    onValueChange = { if (it.length <= 128) confirmPass = it },
                    label = copy.confirmNewPassword,
                    isDarkMode = isDarkMode,
                    showDesc = copy.showPassword,
                    hideDesc = copy.hidePassword,
                    testTag = "forgot_confirm_password_input"
                )
                AuthErrorBox(errorMessage, isDarkMode)
                Spacer(modifier = Modifier.height(14.dp))
                Button(
                    onClick = { onSaveNewPassword(newPass, confirmPass) },
                    enabled = !isLoading,
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = ModalBluePrimary, contentColor = Color.White),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp)
                        .testTag("forgot_save_password_button")
                ) {
                    if (isLoading) {
                        CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp, color = Color.White)
                    } else {
                        Text(copy.saveNewPasswordBtn, fontFamily = InterFontFamily, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(4.dp))
        TextButton(
            onClick = onBack,
            enabled = !isLoading,
            modifier = Modifier.heightIn(min = 48.dp)
        ) {
            Text(
                text = copy.otpBackBtn,
                fontFamily = InterFontFamily,
                fontSize = 13.sp,
                color = if (isDarkMode) Color(0xFFB8C4DC) else Color(0xFF465373)
            )
        }
    }
}

@Composable
fun DobVerificationGateDialog(
    language: AppLanguage,
    copy: AuthSuiteCopy,
    isDarkMode: Boolean,
    isLoading: Boolean,
    errorMessage: String?,
    onConfirmDob: (String) -> Unit,
    onSignOut: () -> Unit
) {
    val context = LocalContext.current
    var dobIso by remember { mutableStateOf("") }
    var localError by remember { mutableStateOf<String?>(null) }

    val textColor = if (isDarkMode) Color.White else Color(0xFF0E1736)
    val subColor = if (isDarkMode) Color(0xFFB8C4DC) else Color(0xFF465373)
    val borderColor = if (isDarkMode) Color.White.copy(alpha = 0.16f) else Color(0xFFD5DCEB)

    fun showDobPicker() {
        val cal = Calendar.getInstance()
        val maxYear = cal.get(Calendar.YEAR) - 18
        val initY = dobIso.split("-").getOrNull(0)?.toIntOrNull() ?: maxYear
        val initM = (dobIso.split("-").getOrNull(1)?.toIntOrNull() ?: 1) - 1
        val initD = dobIso.split("-").getOrNull(2)?.toIntOrNull() ?: 1
        DatePickerDialog(context, { _, y, m, d ->
            dobIso = String.format(Locale.US, "%04d-%02d-%02d", y, m + 1, d)
            localError = null
        }, initY, initM, initD).apply {
            datePicker.maxDate = System.currentTimeMillis()
        }.show()
    }

    NovaAuthDialogShell(
        language = language,
        isDarkMode = isDarkMode,
        title = copy.dobGateTitle,
        subtitle = copy.dobGateSub,
        dismissable = false,
        onDismiss = {}
    ) {
        Surface(
            shape = RoundedCornerShape(14.dp),
            color = if (isDarkMode) Color(0xFF0E1119) else Color(0xFFF6F8FC),
            border = BorderStroke(1.dp, borderColor),
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 52.dp)
                .clip(RoundedCornerShape(14.dp))
                .clickable(enabled = !isLoading) { showDobPicker() }
                .testTag("dob_gate_picker")
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column {
                    Text(
                        text = copy.dateOfBirth,
                        fontFamily = InterFontFamily,
                        fontSize = 11.5.sp,
                        color = subColor
                    )
                    Text(
                        text = dobIso.ifBlank { copy.dateOfBirthPlaceholder },
                        fontFamily = JetBrainsMonoFamily,
                        fontSize = 14.sp,
                        color = if (dobIso.isNotBlank()) textColor else subColor
                    )
                }
                Icon(
                    imageVector = Icons.Rounded.CalendarMonth,
                    contentDescription = copy.dateOfBirth,
                    tint = ModalBluePrimary
                )
            }
        }

        AuthErrorBox(localError ?: errorMessage, isDarkMode)

        Spacer(modifier = Modifier.height(14.dp))

        Button(
            onClick = {
                when {
                    dobIso.isBlank() -> localError = copy.errDobRequired
                    !AuthApiClient.isAdultDob(dobIso) -> localError = copy.errUnder18
                    else -> {
                        localError = null
                        onConfirmDob(dobIso)
                    }
                }
            },
            enabled = !isLoading,
            shape = RoundedCornerShape(14.dp),
            colors = ButtonDefaults.buttonColors(containerColor = ModalBluePrimary, contentColor = Color.White),
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp)
                .testTag("dob_gate_confirm_button")
        ) {
            if (isLoading) {
                CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp, color = Color.White)
            } else {
                Text(
                    text = copy.dobGateConfirmBtn,
                    fontFamily = InterFontFamily,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 15.sp
                )
            }
        }

        Spacer(modifier = Modifier.height(6.dp))

        TextButton(
            onClick = onSignOut,
            enabled = !isLoading,
            modifier = Modifier
                .heightIn(min = 48.dp)
                .testTag("dob_gate_signout_button")
        ) {
            Text(
                text = copy.dobGateSignOutBtn,
                fontFamily = InterFontFamily,
                fontSize = 13.sp,
                color = subColor
            )
        }
    }
}
